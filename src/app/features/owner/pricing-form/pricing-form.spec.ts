import { TestBed } from "@angular/core/testing";
import { of, throwError } from "rxjs";

import { OwnerPricing, Pricing } from "../../../core/pricing/pricing";
import { ToastService } from "../../../shared/toast/toast.service";
import { OwnerShopService } from "../owner-shop.service";
import { PricingForm } from "./pricing-form";

const saved: OwnerPricing = {
    prices: { solo: { month: 3000, year: 30000 }, boutique: { month: 5000, year: 50000 } },
    payment: { orangeMoney: "+226 70 12 34 56", moov: null, payee: "Awa", note: null },
    updatedAt: null,
};

describe("PricingForm", () => {
    // Jsdom ne connaît pas showModal : on imite l'ouverture et la fermeture
    beforeEach(() => {
        HTMLDialogElement.prototype.showModal = function () {
            this.setAttribute("open", "");
        };
        HTMLDialogElement.prototype.close = function () {
            this.removeAttribute("open");
        };
    });

    async function render(setPricing = (body: Pricing) => of({ ...body, updatedAt: null })) {
        const toast = { show: vi.fn() };
        const sent: { body: Pricing; password: string }[] = [];

        await TestBed.configureTestingModule({
            imports: [PricingForm],
            providers: [
                { provide: ToastService, useValue: toast },
                {
                    provide: OwnerShopService,
                    useValue: {
                        getPricing: () => of(saved),
                        setPricing: (body: Pricing, password: string) => {
                            sent.push({ body, password });
                            return setPricing(body);
                        },
                    },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(PricingForm);
        await fixture.whenStable();
        fixture.detectChanges();

        return { fixture, el: fixture.nativeElement as HTMLElement, toast, sent };
    }

    it("should fill the four prices and show the saving of each year", async () => {
        const { el } = await render();
        const text = el.textContent ?? "";

        // Espace des milliers à l'écran, le nombre seul dans le formulaire
        expect((el.querySelector("#price-boutique_month") as HTMLInputElement).value).toBe(
            "5\u00a0000",
        );
        expect((el.querySelector("#price-solo_month") as HTMLInputElement).value).toBe(
            "3\u00a0000",
        );
        expect(el.querySelectorAll(".group-title").length).toBe(2);
        expect(el.querySelectorAll(".price-row").length).toBe(4);
        expect(text).toContain("17 % de moins · 2 mois offerts");
        expect(text).not.toContain("3 mois");
        expect(text).not.toContain("Orange Money");
    });

    it("should read the typed amount without its spaces", async () => {
        const { fixture, el } = await render();
        const input = el.querySelector("#price-boutique_year") as HTMLInputElement;

        input.value = "60 0000";
        input.dispatchEvent(new Event("input"));

        expect(input.value).toBe("600\u00a0000");
        expect(fixture.componentInstance.form.controls.boutique_year.value).toBe(600000);
    });

    it("should warn when a year costs more than separate months", async () => {
        const { fixture, el } = await render();

        fixture.componentInstance.form.controls.solo_year.setValue(40000);
        fixture.detectChanges();

        expect(el.querySelector(".pill.warn")?.textContent).toContain("Plus cher que 12 × 1 mois");
    });

    it("should refuse a Boutique price below Solo", async () => {
        const { fixture, el } = await render();
        const component = fixture.componentInstance;

        component.form.controls.boutique_month.setValue(2000);
        component.form.markAsDirty();
        component.ask();
        fixture.detectChanges();

        expect(el.querySelector(".cheaper")?.textContent).toContain("ne peut pas coûter moins");
        expect(el.querySelector("dialog")!.open).toBe(false);
    });

    it("should show what changes, ask the password, and keep the payment numbers as they were", async () => {
        const { fixture, el, toast, sent } = await render();
        const component = fixture.componentInstance;

        component.form.controls.boutique_month.setValue(6000);
        component.form.markAsDirty();
        component.ask();
        fixture.detectChanges();

        const dialog = el.querySelector("dialog")!;
        expect(dialog.open).toBe(true);
        expect(dialog.textContent).toContain("Boutique, 1 mois");
        expect(component.changes()).toEqual([
            { label: "Boutique, 1 mois", before: 5000, after: 6000 },
        ]);

        // Sans mot de passe, rien n'est envoyé
        component.confirm();
        expect(sent.length).toBe(0);

        component.confirmPassword.set("secret");
        component.confirm();

        expect(sent[0].password).toBe("secret");
        expect(sent[0].body.prices).toEqual({
            solo: { month: 3000, year: 30000 },
            boutique: { month: 6000, year: 50000 },
        });
        expect(sent[0].body.payment).toEqual(saved.payment);
        expect(toast.show).toHaveBeenCalledWith("Nouveaux prix enregistrés");
    });

    it("should not open the confirmation for a price out of bounds, and show the server error", async () => {
        const { fixture, el, sent } = await render(() =>
            throwError(() => ({ error: { message: "Mot de passe incorrect." } })),
        );
        const component = fixture.componentInstance;

        component.form.controls.boutique_year.setValue(50);
        component.ask();
        expect(el.querySelector("dialog")!.open).toBe(false);

        component.form.controls.boutique_year.setValue(60000);
        component.ask();
        component.confirmPassword.set("faux");
        component.confirm();
        fixture.detectChanges();

        expect(sent.length).toBe(1);
        expect(el.querySelector("dialog [role='alert']")?.textContent).toContain(
            "Mot de passe incorrect",
        );
    });
});
