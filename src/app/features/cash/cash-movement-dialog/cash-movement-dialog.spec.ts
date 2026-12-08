import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";

import { CashMovementDialog } from "./cash-movement-dialog";

describe("CashMovementDialog", () => {
    let fixture: ComponentFixture<CashMovementDialog>;
    let el: HTMLElement;
    let httpMock: HttpTestingController;
    let dialog: HTMLDialogElement;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [CashMovementDialog],
            providers: [provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();

        fixture = TestBed.createComponent(CashMovementDialog);
        el = fixture.nativeElement;
        httpMock = TestBed.inject(HttpTestingController);
        await fixture.whenStable();

        // Jsdom n'implémente pas showModal / close
        dialog = el.querySelector("dialog")!;
        dialog.showModal = function () {
            this.open = true;
        };
        dialog.close = function () {
            this.open = false;
        };
    });

    afterEach(() => httpMock.verify());

    async function typeAmount(value: string) {
        const input = el.querySelector<HTMLInputElement>("input[appamountinput]")!;
        input.value = value;
        input.dispatchEvent(new Event("input"));
        await fixture.whenStable();
    }

    async function chooseReason(value: string) {
        fixture.componentInstance.pickCategory(value);
        await fixture.whenStable();
    }

    async function typeDetail(value: string) {
        const input = el.querySelector<HTMLInputElement>('input[formcontrolname="reason"]')!;
        input.value = value;
        input.dispatchEvent(new Event("input"));
        await fixture.whenStable();
    }

    // Le propriétaire peut payer de sa poche ; l'employé non
    function asOwner() {
        Object.assign(fixture.componentInstance, { isOwner: signal(true) });
    }

    async function clickSubmit() {
        el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
        await fixture.whenStable();
    }

    const options = () =>
        [...el.querySelectorAll(".chip")].map((chip) => chip.textContent!.trim());

    it("should show the title and the reasons of the chosen movement", async () => {
        fixture.componentInstance.open("EXPENSE");
        await fixture.whenStable();
        expect(el.querySelector("h2")?.textContent).toBe("Payer une dépense");
        expect(options()).toContain("Transport");

        // Prendre l'argent n'a pas de motif : c'est le propriétaire qui le prend
        fixture.componentInstance.open("WITHDRAWAL");
        await fixture.whenStable();
        expect(el.querySelector("h2")?.textContent).toBe("Prendre de l'argent");
        expect(el.querySelector(".chip")).toBeNull();
    });

    it("should take the money from the register of another person", async () => {
        fixture.componentInstance.open("WITHDRAWAL", { sessionId: 271, name: "Awa" });
        await fixture.whenStable();
        expect(el.textContent).toContain("caisse de Awa");

        await typeAmount("5000");
        await clickSubmit();

        const req = httpMock.expectOne("/api/cash_movements");
        expect(req.request.body).toEqual({ type: "WITHDRAWAL", amount: 5000, reason: "", sessionId: 271 });
        req.flush({ id: 2 });
    });

    it("should save the movement with its reason, then close and notify", async () => {
        const saved = vi.fn();
        fixture.componentInstance.saved.subscribe(saved);
        fixture.componentInstance.open("EXPENSE");
        await typeAmount("2500");
        await chooseReason("OTHER");
        await typeDetail("  Taxi pour le tissu  ");
        await clickSubmit();

        const req = httpMock.expectOne("/api/cash_movements");
        expect(req.request.body).toEqual({
            type: "EXPENSE",
            amount: 2500,
            category: "OTHER",
            reason: "Taxi pour le tissu",
        });
        req.flush({ id: 1 });
        await fixture.whenStable();

        expect(dialog.open).toBe(false);
        expect(saved).toHaveBeenCalled();
    });

    it("should not require the detail when a reason is chosen, except Autre", async () => {
        fixture.componentInstance.open("DEPOSIT");
        await typeAmount("1000");
        await chooseReason("OTHER");
        await clickSubmit();

        httpMock.expectNone("/api/cash_movements");
        expect(el.textContent).toContain("Précisez la raison du mouvement.");

        await chooseReason("CHANGE");
        await clickSubmit();

        const req = httpMock.expectOne("/api/cash_movements");
        expect(req.request.body).toEqual({
            type: "DEPOSIT",
            amount: 1000,
            category: "CHANGE",
            reason: "",
        });
        req.flush({ id: 1 });
    });

    it("should save an expense with the amount and one tap", async () => {
        fixture.componentInstance.open("EXPENSE");
        await typeAmount("2500");
        expect(el.querySelector('input[formcontrolname="reason"]')).toBeNull();
        await chooseReason("TRANSPORT");
        await clickSubmit();

        const req = httpMock.expectOne("/api/cash_movements");
        expect(req.request.body).toEqual({
            type: "EXPENSE",
            amount: 2500,
            category: "TRANSPORT",
            reason: "",
        });
        req.flush({ id: 1 });
    });

    it("should offer to pay the rest of an expense from the owner's pocket", async () => {
        asOwner();
        fixture.componentInstance.open("EXPENSE");
        await typeAmount("15000");
        await chooseReason("FOOD");
        await clickSubmit();

        httpMock
            .expectOne("/api/cash_movements")
            .flush(
                { message: "x", code: "CASH_SHORT", missing: 5000 },
                { status: 409, statusText: "Conflict" },
            );
        await fixture.whenStable();

        expect(el.textContent!.replace(/\s/g, "")).toContain("Ilmanque5000F");
        const accept = [...el.querySelectorAll("button")].find((b) =>
            b.textContent!.includes("le reste"),
        )!;
        accept.click();
        await fixture.whenStable();

        const req = httpMock.expectOne("/api/cash_movements");
        expect(req.request.body.coverShortfall).toBe(true);
        req.flush({ id: 1 });
    });

    it("should tell an employee to ask the owner when the drawer is short", async () => {
        fixture.componentInstance.open("EXPENSE");
        await typeAmount("15000");
        await chooseReason("FOOD");
        await clickSubmit();

        httpMock
            .expectOne("/api/cash_movements")
            .flush(
                { message: "x", code: "CASH_SHORT", missing: 5000 },
                { status: 409, statusText: "Conflict" },
            );
        await fixture.whenStable();

        expect(el.querySelector('[role="alert"]')!.textContent).toContain(
            "Il n'y a pas assez dans le tiroir, demandez au propriétaire.",
        );
        expect(el.textContent).not.toContain("de ma poche");
    });

    it("should refuse a withdrawal larger than the drawer", async () => {
        asOwner();
        fixture.componentInstance.open("WITHDRAWAL");
        await typeAmount("15000");
        await clickSubmit();

        httpMock
            .expectOne("/api/cash_movements")
            .flush(
                { message: "x", code: "CASH_SHORT", missing: 5000 },
                { status: 409, statusText: "Conflict" },
            );
        await fixture.whenStable();

        expect(el.querySelector('[role="alert"]')!.textContent!.replace(/\s/g, "")).toContain(
            "Iln'yaque10000Fdansletiroir",
        );
    });

    it("should ask what the money is for before saving", async () => {
        fixture.componentInstance.open("EXPENSE");
        await typeAmount("1000");
        await clickSubmit();

        httpMock.expectNone("/api/cash_movements");
        expect(el.textContent).toContain("Choisissez pour quoi.");
    });

    it("should not require the detail for a withdrawal", async () => {
        fixture.componentInstance.open("WITHDRAWAL");
        await typeAmount("1000");
        await clickSubmit();

        const req = httpMock.expectOne("/api/cash_movements");
        expect(req.request.body).toEqual({ type: "WITHDRAWAL", amount: 1000, reason: "" });
        req.flush({ id: 1 });
    });

    it("should refuse a zero amount without calling the API", async () => {
        fixture.componentInstance.open("EXPENSE");
        await typeAmount("0");
        await chooseReason("FOOD");
        await clickSubmit();

        httpMock.expectNone("/api/cash_movements");
        expect(el.textContent).toContain("Le montant doit être un nombre entier supérieur à 0.");
    });

    it("should keep the dialog open and show the API error", async () => {
        fixture.componentInstance.open("EXPENSE");
        await typeAmount("500");
        await chooseReason("FOOD");
        await clickSubmit();

        httpMock
            .expectOne("/api/cash_movements")
            .flush(
                { message: "Aucune session de caisse ouverte aujourd'hui." },
                { status: 409, statusText: "Conflict" },
            );
        await fixture.whenStable();

        expect(dialog.open).toBe(true);
        expect(el.querySelector('[role="alert"]')?.textContent).toContain("Aucune session");
    });
});
