import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";
import { LOCALE_ID } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { of } from "rxjs";

import { ShopHealth } from "../owned-shop.model";
import { OwnerShopService } from "../owner-shop.service";
import { ShopHealthCard } from "./shop-health";

registerLocaleData(localeFr);

const health = (overrides: Partial<ShopHealth> = {}): ShopHealth => ({
    shop_id: 5,
    name: "Chez Awa",
    health: "green",
    days_used_7: 6,
    days_used_14: 12,
    last_sale_at: new Date().toISOString(),
    features: [
        { key: "sales", label: "Caisse", used: true, days: 12 },
        { key: "users", label: "Employés", used: false, days: 0 },
    ],
    active_days: [],
    startup: {
        installed: true,
        products: 14,
        active_employees: 0,
        first_sale_at: "2026-11-03T10:00:00Z",
    },
    device: "tablet",
    pending: { sales: 0, since: null, too_long: false },
    ...overrides,
});

describe("ShopHealthCard", () => {
    const render = async (value: ShopHealth) => {
        const getShopHealth = vi.fn(() => of(value));
        await TestBed.configureTestingModule({
            imports: [ShopHealthCard],
            providers: [
                { provide: LOCALE_ID, useValue: "fr" },
                { provide: OwnerShopService, useValue: { getShopHealth } },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(ShopHealthCard);
        fixture.componentRef.setInput("shopId", 5);
        await fixture.whenStable();
        fixture.detectChanges();
        return { el: fixture.nativeElement as HTMLElement, getShopHealth };
    };

    it("should say how often the shop is used, with its device and a 14-day strip", async () => {
        const { el, getShopHealth } = await render(health());

        expect(getShopHealth).toHaveBeenCalledWith(5);
        expect(el.querySelector(".badge")?.textContent?.trim()).toBe("Active");
        expect(el.textContent).toContain("Utilisée 12 jours sur 14");
        expect(el.textContent).toContain("Tablette");
        expect(el.querySelectorAll(".cell").length).toBe(14);
    });

    it("should tick the startup steps that are done", async () => {
        const { el } = await render(health());

        const done = [...el.querySelectorAll(".steps li.done .step-label")].map((s) =>
            s.textContent?.replace(": fait", "").trim(),
        );
        expect(done).toEqual(["Appli installée", "Produits ajoutés", "Première vente"]);
        expect(el.textContent).toContain("3/4");
        expect(el.querySelector(".feat.used")?.textContent).toContain("12 j");
    });

    it("should warn when offline sales wait for more than 24 hours", async () => {
        const { el } = await render(
            health({ pending: { sales: 3, since: "2026-11-26T08:00:00Z", too_long: true } }),
        );

        const alert = el.querySelector('[role="alert"]');
        expect(alert?.textContent?.replace(/\s+/g, " ")).toContain(
            "3 ventes faites sans internet attendent d'être envoyées",
        );
    });

    it("should not warn when no sale waits", async () => {
        const { el } = await render(health());
        expect(el.querySelector('[role="alert"]')).toBeNull();
    });
});
