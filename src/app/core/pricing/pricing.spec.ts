import { DURATIONS, Prices, hasPaymentNumber, savingBadge, savingOf } from "./pricing";

const prices: Prices = { month: 5000, quarter: 13500, year: 50000, extraShop: 3000 };
const [month, quarter, year] = DURATIONS;

describe("pricing", () => {
    it("should compute the saving of 3 months against 3 separate months", () => {
        const saving = savingOf(prices, quarter);

        expect(saving).toEqual({
            perMonth: 4500,
            percent: 10,
            freeMonths: 0,
            moreExpensive: false,
        });
        expect(savingBadge(saving)).toBe("−10 %");
    });

    it("should say months offered for the year when the saving covers whole months", () => {
        const saving = savingOf(prices, year);

        expect(saving.perMonth).toBe(4167);
        expect(saving.percent).toBe(17);
        expect(savingBadge(saving)).toBe("2 mois offerts");
        expect(savingBadge(savingOf({ ...prices, year: 55000 }, year))).toBe("1 mois offert");
    });

    it("should show no badge for one month and flag a longer duration that costs more", () => {
        expect(savingBadge(savingOf(prices, month))).toBeNull();

        const dearer = savingOf({ ...prices, quarter: 16000 }, quarter);
        expect(dearer.moreExpensive).toBe(true);
        expect(savingBadge(dearer)).toBeNull();
    });

    it("should need at least one Mobile Money number to pay by hand", () => {
        const none = { orangeMoney: null, moov: null, payee: "Awa", note: null };

        expect(hasPaymentNumber(none)).toBe(false);
        expect(hasPaymentNumber({ ...none, moov: "+226 70 00 00 00" })).toBe(true);
    });
});
