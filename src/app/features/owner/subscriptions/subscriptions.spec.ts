import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";
import { LOCALE_ID } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";

import { AuthService } from "../../../core/auth/auth.service";
import { OwnerShopService } from "../owner-shop.service";
import { Subscriptions } from "./subscriptions";

registerLocaleData(localeFr);

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

const shop = (id: number, name: string, endsIn: number) => ({
    id,
    name,
    status: "ACTIVE",
    created_at: "2026-11-01T10:00:00Z",
    deleted_at: null,
    trial_ends_at: inDays(endsIn),
    paid_until: null,
    access_ends_at: inDays(endsIn),
    admin_name: "Awa",
    admin_email: null,
    phone: null,
    city: null,
});

describe("Subscriptions", () => {
    it("should gather the switch, the shops ending soon and the price section", async () => {
        await TestBed.configureTestingModule({
            imports: [Subscriptions],
            providers: [
                provideRouter([]),
                { provide: LOCALE_ID, useValue: "fr" },
                {
                    provide: AuthService,
                    useValue: { user: () => null, isOwner: () => true, isAdmin: () => false },
                },
                {
                    provide: OwnerShopService,
                    useValue: {
                        getShops: () => of([shop(1, "Alpha", 20), shop(2, "Beta", 3)]),
                        getSubscriptions: () => of({ enabled: true, changedAt: null }),
                        getMargins: () => of({ days: 30, rows: [] }),
                        getPricing: () =>
                            of({
                                prices: {
                                    month: 5000,
                                    quarter: 13500,
                                    year: 50000,
                                    extraShop: 3000,
                                },
                                payment: { orangeMoney: null, moov: null, payee: null, note: null },
                                updatedAt: null,
                            }),
                    },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(Subscriptions);
        await fixture.whenStable();
        fixture.detectChanges();
        const el = fixture.nativeElement as HTMLElement;

        expect(el.querySelector("app-subscriptions-switch")).not.toBeNull();
        // Seule la boutique dont l'essai finit dans 3 jours est une échéance proche
        const names = Array.from(el.querySelectorAll(".rows strong")).map((n) => n.textContent);
        expect(names).toEqual(["Beta"]);
        expect(el.querySelector(".rows a")?.getAttribute("href")).toBe("/owner/shops/2");
        expect(el.querySelector("app-pricing-form")).not.toBeNull();
        expect(el.textContent).toContain("Formule et prix");
        expect(el.querySelector("app-price-hints")).not.toBeNull();
    });
});
