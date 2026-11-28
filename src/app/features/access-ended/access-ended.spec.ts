import { TestBed } from "@angular/core/testing";
import { LOCALE_ID, signal } from "@angular/core";
import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";
import { provideRouter } from "@angular/router";
import { NEVER, Observable, of } from "rxjs";

import { AccessEnded } from "./access-ended";
import { AuthService } from "../../core/auth/auth.service";
import { Pricing } from "../../core/pricing/pricing";
import { ShopSettingsService } from "../../core/shop/shop-settings.service";
import { ExportService } from "../settings/settings-export/export.service";

registerLocaleData(localeFr);

describe("AccessEnded", () => {
    const prices = { month: 5000, quarter: 13500, year: 50000, extraShop: 3000 };

    const noPayment = { orangeMoney: null, moov: null, payee: null, note: null };
    let pricingCalls = 0;

    async function render(
        payment: Pricing["payment"],
        { admin = true, pricing }: { admin?: boolean; pricing?: Observable<Pricing> } = {},
    ) {
        pricingCalls = 0;
        await TestBed.configureTestingModule({
            imports: [AccessEnded],
            providers: [
                provideRouter([]),
                { provide: LOCALE_ID, useValue: "fr" },
                {
                    provide: AuthService,
                    useValue: {
                        access: signal({
                            state: "ended",
                            endsAt: null,
                            daysLeft: 0,
                            blocked: true,
                        }),
                        isAdmin: () => admin,
                        refreshUser: () => of(null),
                        logout: () => {},
                    },
                },
                {
                    provide: ShopSettingsService,
                    useValue: {
                        getPricing: () => {
                            pricingCalls += 1;
                            return pricing ?? of({ prices, payment });
                        },
                        defaultCountryCode: () => "226",
                        info: () => ({ phone: "+226 70 12 34 56" }),
                    },
                },
                { provide: ExportService, useValue: {} },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(AccessEnded);
        // Un chargement sans fin ne devient jamais stable : on regarde l'écran tout de suite
        if (pricing) fixture.detectChanges();
        else await fixture.whenStable();
        fixture.detectChanges();
        return (fixture.nativeElement as HTMLElement).textContent!.replace(/ /g, " ");
    }

    it("should show how to pay with the three prices and the payment numbers", async () => {
        const text = await render({
            orangeMoney: "+226 70 00 11 22",
            moov: null,
            payee: null,
            note: null,
        });

        expect(text).toContain("Comment payer");
        expect(text).toContain("5 000 F");
        expect(text).toContain("13 500 F");
        expect(text).toContain("Orange Money");
        expect(text).toContain("Prévenir le support");
    });

    it("should still show the prices and ask to write to support without a payment number", async () => {
        const text = await render({ orangeMoney: null, moov: null, payee: null, note: null });

        expect(text).toContain("Comment payer");
        expect(text).toContain("50 000 F");
        expect(text).not.toContain("Orange Money");
        expect(text).toContain("Écrire au support");
    });

    it("should not ask for the prices when the account is not the admin", async () => {
        const text = await render(noPayment, { admin: false });

        expect(pricingCalls).toBe(0);
        expect(text).toContain("Demandez à l'administrateur");
    });

    it("should not tell to write to support while the prices are loading", async () => {
        const text = await render(noPayment, { pricing: NEVER });

        expect(text).toContain("Comment payer");
        expect(text).not.toContain("Écrivez au support");
    });
});
