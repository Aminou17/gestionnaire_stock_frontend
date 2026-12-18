import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";
import { LOCALE_ID } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";

import { ShopValue } from "../owned-shop.model";
import { OwnerShopService } from "../owner-shop.service";
import { ValuePanel } from "./value-panel";

registerLocaleData(localeFr);

const shop = (id: number, patch: Partial<ShopValue> = {}) =>
    ({
        shop_id: id,
        name: `Commerce ${id}`,
        sales_count: 0,
        revenue: 0,
        margin: 0,
        credit_collected: 0,
        page_views: 0,
        data_bytes: 0,
        photo_bytes: 0,
        ...patch,
    }) as ShopValue;

describe("ValuePanel", () => {
    const render = async (rows: ShopValue[], hostingCost = 0) => {
        const setHostingCost = vi.fn((amount: number) => of({ hosting_cost: amount }));
        await TestBed.configureTestingModule({
            imports: [ValuePanel],
            providers: [
                provideRouter([]),
                { provide: LOCALE_ID, useValue: "fr" },
                {
                    provide: OwnerShopService,
                    useValue: {
                        getValues: () =>
                            of({
                                from: "2026-11-01",
                                to: "2026-11-30",
                                days: 30,
                                hosting_cost: hostingCost,
                                rows,
                            }),
                        getPricing: () =>
                            of({
                                prices: {
                                    solo: { month: 3000, year: 30000 },
                                    boutique: { month: 5000, year: 50000 },
                                },
                            }),
                        setHostingCost,
                    },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(ValuePanel);
        fixture.componentRef.setInput("period", { from: "2026-11-01", to: "2026-11-30" });
        await fixture.whenStable();
        fixture.detectChanges();
        return { fixture, el: fixture.nativeElement as HTMLElement, setHostingCost };
    };

    const text = (el: Element) => el.textContent!.replace(/\s/g, " ");

    it("should propose a formula per size and compare it to the current price", async () => {
        const { el } = await render([
            shop(1, { sales_count: 90, margin: 150000, page_views: 10 }),
            shop(2, { sales_count: 2000, margin: 900000, page_views: 10 }),
        ]);

        const offers = [...el.querySelectorAll(".offer")].map(text);
        expect(offers).toHaveLength(2);
        expect(offers[0]).toContain("Petite");
        expect(offers[0]).toContain("4 500 F");
        expect(offers[1]).toContain("Grande");
        expect(offers[1]).toContain("27 000 F");
        expect(text(el)).toContain("Essentiel 3 000 F, Commerce 5 000 F");
    });

    it("should list the shops by monthly margin and hide those without any activity", async () => {
        const { el } = await render([
            shop(1, { sales_count: 10, margin: 20000 }),
            shop(2, { sales_count: 50, margin: 80000 }),
            shop(3),
        ]);

        const names = [...el.querySelectorAll(".rows .name")].map((n) => n.textContent);
        expect(names).toEqual(["Commerce 2", "Commerce 1"]);
        expect(text(el)).toContain("1 commerce sans vente ni activité");
    });

    it("should save the hosting cost and show each shop's share", async () => {
        const { fixture, el, setHostingCost } = await render([
            shop(1, { sales_count: 10, margin: 20000, page_views: 10, data_bytes: 10 }),
            shop(2, { sales_count: 10, margin: 20000, page_views: 10, data_bytes: 10 }),
        ]);

        const input = el.querySelector<HTMLInputElement>(".hosting input")!;
        input.value = "12 000";
        input.dispatchEvent(new Event("input"));
        el.querySelector<HTMLButtonElement>(".hosting button")!.click();
        fixture.detectChanges();

        expect(setHostingCost).toHaveBeenCalledWith(12000);
        expect(text(el.querySelector(".rows")!)).toContain("6 000 F");
    });

    it("should refuse a cost that is not a whole number of francs", async () => {
        const { fixture, el, setHostingCost } = await render([]);

        const input = el.querySelector<HTMLInputElement>(".hosting input")!;
        input.value = "12,5";
        input.dispatchEvent(new Event("input"));
        el.querySelector<HTMLButtonElement>(".hosting button")!.click();
        fixture.detectChanges();

        expect(setHostingCost).not.toHaveBeenCalled();
        expect(el.querySelector("#cost-error")!.textContent).toContain("francs");
    });
});
