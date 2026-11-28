import { barHeight, byWeek, lastDays } from "./usage-days";

describe("usage days", () => {
    const today = new Date(2026, 10, 23, 14, 0);

    it("should list the last days, oldest first, with zero for a day without activity", () => {
        const days = lastDays(
            [{ shop_id: 1, day: "2026-11-22", views: 9, employee_views: null }],
            3,
            today,
        );

        expect(days.map((d) => d.day)).toEqual(["2026-11-21", "2026-11-22", "2026-11-23"]);
        expect(days.map((d) => d.views)).toEqual([0, 9, 0]);
    });

    it("should cross a month change", () => {
        const days = lastDays([], 3, new Date(2026, 11, 1));

        expect(days.map((d) => d.day)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01"]);
    });

    it("should size a bar against the busiest day, with a visible minimum", () => {
        expect(barHeight(50, 100)).toBe(50);
        expect(barHeight(100, 100)).toBe(100);
        expect(barHeight(1, 1000)).toBe(8);
        expect(barHeight(0, 100)).toBe(0);
        expect(barHeight(5, 0)).toBe(0);
    });

    it("should group the days by week, the last bar ending today", () => {
        const days = lastDays(
            [
                { shop_id: 1, day: "2026-11-23", views: 4, employee_views: null },
                { shop_id: 1, day: "2026-11-17", views: 2, employee_views: null },
                { shop_id: 1, day: "2026-11-16", views: 7, employee_views: null },
            ],
            10,
            today,
        );
        const weeks = byWeek(days);

        // 10 jours : 3 jours puis 7 jours ; chaque semaine commence à son premier jour
        expect(weeks.map((w) => w.day)).toEqual(["2026-11-14", "2026-11-17"]);
        expect(weeks.map((w) => w.views)).toEqual([7, 6]);
    });
});
