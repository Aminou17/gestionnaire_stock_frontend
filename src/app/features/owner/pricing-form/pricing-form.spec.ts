import { TestBed } from "@angular/core/testing";
import { of, throwError } from "rxjs";

import { OwnerPricing, Pricing } from "../../../core/pricing/pricing";
import { ToastService } from "../../../shared/toast/toast.service";
import { OwnerShopService } from "../owner-shop.service";
import { PricingForm } from "./pricing-form";

const saved: OwnerPricing = {
    prices: { month: 5000, quarter: 13500, year: 50000, extraShop: 3000 },
    payment: { orangeMoney: "+226 70 12 34 56", moov: null, payee: "Awa", note: null },
    updatedAt: null,
};

describe("PricingForm", () => {
    async function render(setPricing = (body: Pricing) => of({ ...body, updatedAt: null })) {
        const toast = { show: vi.fn() };
        const sent: Pricing[] = [];

        await TestBed.configureTestingModule({
            imports: [PricingForm],
            providers: [
                { provide: ToastService, useValue: toast },
                {
                    provide: OwnerShopService,
                    useValue: {
                        getPricing: () => of(saved),
                        setPricing: (body: Pricing) => {
                            sent.push(body);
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

    it("should fill the form and show the saving of each duration", async () => {
        const { el } = await render();
        const text = el.textContent ?? "";

        // Espace des milliers à l'écran, le nombre seul dans le formulaire
        expect((el.querySelector("#price-month") as HTMLInputElement).value).toBe("5\u00a0000");
        expect(text).toContain("10 % de moins");
        expect(text).toContain("17 % de moins · 2 mois offerts");
        expect(text).toContain("Orange Money au +226 70 12 34 56");
    });

    it("should read the typed amount without its spaces", async () => {
        const { fixture, el } = await render();
        const input = el.querySelector("#price-year") as HTMLInputElement;

        input.value = "60 0000";
        input.dispatchEvent(new Event("input"));

        expect(input.value).toBe("600\u00a0000");
        expect(fixture.componentInstance.form.controls.year.value).toBe(600000);
    });

    it("should warn when a longer duration costs more than separate months", async () => {
        const { fixture, el } = await render();

        fixture.componentInstance.form.controls.quarter.setValue(16000);
        fixture.detectChanges();

        expect(el.querySelector(".pill.warn")?.textContent).toContain("Plus cher que 3 × 1 mois");
    });

    it("should send whole numbers and say it is saved", async () => {
        const { fixture, toast, sent } = await render();
        const form = fixture.componentInstance.form;

        form.controls.month.setValue(6000);
        form.markAsDirty();
        fixture.componentInstance.save();

        expect(sent[0].prices).toEqual({
            month: 6000,
            quarter: 13500,
            year: 50000,
            extraShop: 3000,
        });
        expect(toast.show).toHaveBeenCalledWith("Prix et paiement enregistrés");
    });

    it("should not send a price out of bounds and show the server error otherwise", async () => {
        const { fixture, el, sent } = await render(() =>
            throwError(() => ({ error: { message: "Le numéro Moov n'est pas valide." } })),
        );
        const form = fixture.componentInstance.form;

        form.controls.year.setValue(50);
        fixture.componentInstance.save();
        expect(sent.length).toBe(0);

        form.controls.year.setValue(50000);
        fixture.componentInstance.save();
        fixture.detectChanges();
        expect(el.querySelector("[role='alert']")?.textContent).toContain("Moov");
    });
});
