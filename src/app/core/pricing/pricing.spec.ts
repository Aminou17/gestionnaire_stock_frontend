import {
    DURATIONS,
    PlanPrices,
    Prices,
    hasPaymentNumber,
    planOf,
    pricesOf,
    savingBadge,
    savingOf,
} from "./pricing";

const boutique: PlanPrices = { month: 5000, year: 50000 };
const [month, year] = DURATIONS;

describe("pricing", () => {
    it("should offer only one month and one year", () => {
        expect(DURATIONS.map((d) => d.key)).toEqual(["month", "year"]);
    });

    it("should say months offered for the year when the saving covers whole months", () => {
        const saving = savingOf(boutique, year);

        expect(saving.perMonth).toBe(4167);
        expect(saving.percent).toBe(17);
        expect(savingBadge(saving)).toBe("2 mois offerts");
        expect(savingBadge(savingOf({ ...boutique, year: 55000 }, year))).toBe("1 mois offert");
        expect(savingBadge(savingOf({ ...boutique, year: 57000 }, year))).toBe("−5 %");
    });

    it("should show no badge for one month and flag a year that costs more", () => {
        expect(savingBadge(savingOf(boutique, month))).toBeNull();

        const dearer = savingOf({ ...boutique, year: 70000 }, year);
        expect(dearer.moreExpensive).toBe(true);
        expect(savingBadge(dearer)).toBeNull();
    });

    it("should read the prices of each plan", () => {
        const prices: Prices = { solo: { month: 3000, year: 30000 }, boutique };

        expect(pricesOf(prices, "SOLO").month).toBe(3000);
        expect(pricesOf(prices, "BOUTIQUE").year).toBe(50000);
        expect(planOf("SOLO")?.label).toBe("Essentiel");
        expect(planOf(null)).toBeNull();
    });

    it("should need at least one Mobile Money number to pay by hand", () => {
        const none = { orangeMoney: null, moov: null, payee: "Awa", note: null };

        expect(hasPaymentNumber(none)).toBe(false);
        expect(hasPaymentNumber({ ...none, moov: "+226 70 00 00 00" })).toBe(true);
    });
});
