import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";
import { LOCALE_ID } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { of } from "rxjs";

import { OwnerShopService } from "../owner-shop.service";
import { PriceHints } from "./price-hints";

registerLocaleData(localeFr);

const row = (id: number, sales: number, margin: number) => ({
    shop_id: id,
    name: `Boutique ${id}`,
    sales_count: sales,
    revenue: margin * 4,
    cost: margin * 3,
    margin,
    margin_rate: 25,
});

describe("PriceHints", () => {
    const render = async (rows: ReturnType<typeof row>[]) => {
        const getMargins = vi.fn((days: number) => of({ days, rows }));
        await TestBed.configureTestingModule({
            imports: [PriceHints],
            providers: [
                { provide: LOCALE_ID, useValue: "fr" },
                { provide: OwnerShopService, useValue: { getMargins } },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(PriceHints);
        await fixture.whenStable();
        fixture.detectChanges();
        return { fixture, getMargins };
    };

    it("should suggest monthly prices from the middle shop's margin over 30 days", async () => {
        const { fixture, getMargins } = await render([
            row(1, 40, 100000),
            row(2, 20, 40000),
            row(3, 0, 0),
        ]);

        // Marges de 100 000 et 40 000 : la médiane est 70 000 ; 1 % = 700 F, 5 % = 3 500 F
        expect(getMargins).toHaveBeenCalledWith(30);
        expect(fixture.componentInstance.monthlyMedian()).toBe(70000);
        expect(fixture.componentInstance.hints().map((h) => h.amount)).toEqual([
            700, 1400, 2100, 3500,
        ]);
        expect(fixture.nativeElement.textContent.replace(/\s/g, " ")).toContain("3 500 F");
    });

    it("should wait for sales before suggesting anything", async () => {
        const { fixture } = await render([row(1, 0, 0)]);

        expect(fixture.componentInstance.monthlyMedian()).toBe(0);
        expect(fixture.nativeElement.textContent).toContain("quand les boutiques auront vendu");
    });
});
