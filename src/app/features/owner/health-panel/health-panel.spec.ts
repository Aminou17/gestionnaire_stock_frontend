import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";

import { ShopHealth } from "../owned-shop.model";
import { OwnerShopService } from "../owner-shop.service";
import { HealthPanel } from "./health-panel";

const feature = (key: string, label: string, days: number) => ({
    key,
    label,
    used: days > 0,
    days,
});

const shop = (id: number, name: string, health: ShopHealth["health"]): ShopHealth => ({
    shop_id: id,
    name,
    health,
    days_used_7: 5,
    days_used_14: 9,
    last_sale_at: null,
    features: [
        feature("sales", "Caisse", 9),
        feature("stock", "Stock", 4),
        feature("customers", "Clients", 2),
        feature("reports", "Rapports", 1),
        feature("users", "Employés", 0),
    ],
    active_days: [],
    startup: { installed: true, products: 3, active_employees: 1, first_sale_at: null },
    device: "phone",
    pending: { sales: 0, since: null, too_long: false },
});

describe("HealthPanel", () => {
    const setup = async (shops: ShopHealth[]) => {
        await TestBed.configureTestingModule({
            imports: [HealthPanel],
            providers: [
                provideRouter([]),
                { provide: OwnerShopService, useValue: { getHealth: () => of(shops) } },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(HealthPanel);
        await fixture.whenStable();
        fixture.detectChanges();
        return { fixture, el: fixture.nativeElement as HTMLElement };
    };

    it("should sum up the shops by health and keep the order of the API", async () => {
        const { el } = await setup([
            shop(1, "Chez Awa", "red"),
            shop(2, "Chez Issa", "red"),
            shop(3, "Chez Moussa", "green"),
        ]);

        const pills = [...el.querySelectorAll(".pill")].map((p) => p.textContent?.trim());
        expect(pills).toEqual(["2 presque plus utilisées", "1 active"]);

        const names = [...el.querySelectorAll(".row strong")].map((n) => n.textContent);
        expect(names).toEqual(["Chez Awa", "Chez Issa", "Chez Moussa"]);
        expect(el.textContent).toContain("5 j / 7");
        expect(el.querySelector(".device .sr-only")?.textContent).toBe("Téléphone");
        expect(el.querySelector(".days .sr-only")?.textContent).toContain(
            "Utilisée 5 jours sur les 7 derniers",
        );
    });

    it("should show the two most used features and how many more", async () => {
        const { el } = await setup([shop(1, "Chez Awa", "green")]);

        const feats = [...el.querySelectorAll(".feat")].map((f) => f.textContent?.trim());
        expect(feats).toEqual(["Caisse", "Stock", "+2"]);
    });

    it("should filter the list with a summary pill and undo it with a second click", async () => {
        const { fixture, el } = await setup([
            shop(1, "Chez Awa", "red"),
            shop(3, "Chez Moussa", "green"),
        ]);

        const red = el.querySelector(".pill") as HTMLButtonElement;
        red.click();
        fixture.detectChanges();

        expect(red.getAttribute("aria-pressed")).toBe("true");
        expect(el.querySelectorAll(".row").length).toBe(1);

        red.click();
        fixture.detectChanges();
        expect(el.querySelectorAll(".row").length).toBe(2);
    });
});
