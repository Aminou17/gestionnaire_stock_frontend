import { ShopValue } from "./owned-shop.model";
import { monthlyCosts, perMonth, readableBytes, sizeOf, sizeOffers } from "./value";

const shop = (id: number, patch: Partial<ShopValue> = {}): ShopValue =>
    ({
        shop_id: id,
        name: `Boutique ${id}`,
        sales_count: 0,
        revenue: 0,
        margin: 0,
        credit_collected: 0,
        page_views: 0,
        data_bytes: 0,
        ...patch,
    }) as ShopValue;

describe("value", () => {
    it("should bring an amount back to a 30-day month", () => {
        expect(perMonth(7000, 7)).toBe(30000);
        expect(perMonth(5000, 0)).toBe(0);
    });

    it("should size a shop by its sales per day", () => {
        expect(sizeOf(270, 30)).toBe("small");
        expect(sizeOf(300, 30)).toBe("medium");
        expect(sizeOf(1500, 30)).toBe("medium");
        expect(sizeOf(1530, 30)).toBe("large");
    });

    it("should split the hosting half by activity, half by data", () => {
        const costs = monthlyCosts(
            [
                shop(1, { page_views: 300, data_bytes: 100 }),
                shop(2, { page_views: 100, data_bytes: 300 }),
            ],
            10000,
        );

        // (75 % + 25 %) / 2 et (25 % + 75 %) / 2
        expect(costs.get(1)).toBe(5000);
        expect(costs.get(2)).toBe(5000);
    });

    it("should share equally when no shop has any activity or data", () => {
        const costs = monthlyCosts([shop(1), shop(2), shop(3), shop(4)], 8000);
        expect(costs.get(3)).toBe(2000);
    });

    it("should suggest 3 % of the middle shop's monthly margin, rounded up to 500 F", () => {
        const offers = sizeOffers(
            [
                shop(1, { sales_count: 100, margin: 200000, credit_collected: 30000 }),
                shop(2, { sales_count: 60, margin: 100000, credit_collected: 10000 }),
                shop(3, { sales_count: 0 }),
            ],
            30,
            new Map([
                [1, 500],
                [2, 300],
            ]),
        );

        expect(offers).toHaveLength(1);
        const [small] = offers;
        expect(small.label).toBe("Petite");
        expect(small.shops).toBe(2);
        expect(small.margin).toBe(150000);
        expect(small.credits).toBe(20000);
        // 3 % de 150 000 = 4 500 F ; 2 % = 3 000 F ; 5 % = 7 500 F
        expect(small.price).toBe(4500);
        expect(small.low).toBe(3000);
        expect(small.high).toBe(7500);
    });

    it("should never go below twice the cost, nor below 1 000 F", () => {
        const cheap = sizeOffers([shop(1, { sales_count: 10, margin: 10000 })], 30, new Map());
        expect(cheap[0].price).toBe(1000);

        const costly = sizeOffers(
            [shop(1, { sales_count: 10, margin: 10000 })],
            30,
            new Map([[1, 1800]]),
        );
        expect(costly[0].price).toBe(4000);
    });

    it("should write sizes in Ko and Mo", () => {
        expect(readableBytes(300)).toBe("1 Ko");
        expect(readableBytes(850 * 1024)).toBe("850 Ko");
        expect(readableBytes(12.4 * 1024 * 1024).replace(/\s/g, " ")).toBe("12,4 Mo");
    });
});
