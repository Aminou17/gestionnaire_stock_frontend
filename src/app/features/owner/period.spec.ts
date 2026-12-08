import { lastMonth, lastPeriod, periodDays, periodProblem, thisMonth } from "./period";

describe("period", () => {
    const today = new Date(2026, 11, 8);

    it("should count both ends of a period", () => {
        expect(periodDays({ from: "2026-11-01", to: "2026-11-30" })).toBe(30);
        expect(periodDays({ from: "2026-12-08", to: "2026-12-08" })).toBe(1);
    });

    it("should build the usual periods from today", () => {
        expect(lastPeriod(7, today)).toEqual({ from: "2026-12-02", to: "2026-12-08" });
        expect(thisMonth(today)).toEqual({ from: "2026-12-01", to: "2026-12-08" });
        expect(lastMonth(today)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
        expect(lastMonth(new Date(2027, 0, 15))).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    });

    it("should refuse dates in the wrong order, missing, or more than a year apart", () => {
        expect(periodProblem({ from: "2026-11-01", to: "2026-11-30" })).toBeNull();
        expect(periodProblem({ from: "2026-12-01", to: "2026-11-01" })).toContain("avant");
        expect(periodProblem({ from: "", to: "2026-11-01" })).toContain("deux dates");
        expect(periodProblem({ from: "2025-01-01", to: "2026-06-01" })).toContain("Un an");
    });
});
