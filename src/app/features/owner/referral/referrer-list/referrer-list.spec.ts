import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";

import { ReferrerRow } from "../referral.model";
import { ReferrerList } from "./referrer-list";

const row = (id: number, firstName: string, lastName: string, extra: Partial<ReferrerRow> = {}) =>
    ({
        id,
        code: `CODE${id}`,
        firstName,
        lastName,
        email: `${firstName.toLowerCase()}@example.invalid`,
        commissionRate: 25,
        status: "ACTIVE",
        hasPassword: true,
        shopsCount: 1,
        balance: { pending: 0, available: 0, requested: 0, paid: 0 },
        ...extra,
    }) as ReferrerRow;

describe("ReferrerList", () => {
    const render = async (rows: ReferrerRow[]) => {
        await TestBed.configureTestingModule({
            imports: [ReferrerList],
            providers: [provideRouter([])],
        }).compileComponents();

        const fixture = TestBed.createComponent(ReferrerList);
        fixture.componentRef.setInput("rows", rows);
        fixture.detectChanges();
        return { fixture, el: fixture.nativeElement as HTMLElement };
    };

    const names = (el: HTMLElement) =>
        [...el.querySelectorAll(".who strong")].map((s) => s.textContent!.trim());

    it("should find a referrer without typing the accents", async () => {
        const { fixture, el } = await render([row(1, "Issa", "Kaboré"), row(2, "Awa", "Diallo")]);

        const input = el.querySelector<HTMLInputElement>("input[type=search]")!;
        input.value = "kabore";
        input.dispatchEvent(new Event("input"));
        fixture.detectChanges();

        expect(names(el)).toEqual(["Issa Kaboré"]);
    });

    it("should filter with the state chips and show the state badge", async () => {
        const { fixture, el } = await render([
            row(1, "Issa", "Kaboré", { hasPassword: false }),
            row(2, "Awa", "Diallo", {
                balance: { pending: 0, available: 0, requested: 1250, paid: 0 },
            }),
            row(3, "Mariam", "Sawadogo", { status: "SUSPENDED" }),
        ]);

        expect(el.textContent).toContain("Invitation en attente");
        expect(el.textContent!.replace(/\s/g, " ")).toContain("1 250 F demandé");

        const chip = [...el.querySelectorAll<HTMLButtonElement>(".chips .chip")].find((c) =>
            c.textContent!.includes("Suspendus"),
        )!;
        chip.click();
        fixture.detectChanges();

        expect(names(el)).toEqual(["Mariam Sawadogo"]);
    });

    it("should invite to create the first referrer", async () => {
        const { el } = await render([]);

        expect(el.textContent).toContain("Aucun partenaire");
        expect(el.querySelector(".btn-primary")!.textContent).toContain("Nouveau partenaire");
    });
});
