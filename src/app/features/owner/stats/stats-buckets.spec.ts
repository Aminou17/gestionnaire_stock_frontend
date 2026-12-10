import { PlatformDay } from "../owned-shop.model";
import { bucketSize, change, shortAmount, toBuckets } from "./stats-buckets";

// n jours à partir du 1er novembre 2026, 1 000 F et une inscription par jour
const days = (n: number): PlatformDay[] =>
    Array.from({ length: n }, (_, i) => {
        const date = new Date(2026, 10, 1 + i);
        const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        return { day, revenue: 1000, signups: 1 };
    });

describe("stats-buckets", () => {
    it("should choose days, then weeks, then months", () => {
        expect(bucketSize(30)).toBe("day");
        expect(bucketSize(31)).toBe("day");
        expect(bucketSize(90)).toBe("week");
        expect(bucketSize(366)).toBe("month");
    });

    it("should keep one bar per day for a month", () => {
        const buckets = toBuckets(days(30), "day");

        expect(buckets.length).toBe(30);
        expect(buckets[0].revenue).toBe(1000);
    });

    it("should group weeks from the end so the last bar is the current week", () => {
        const buckets = toBuckets(days(10), "week");

        expect(buckets.length).toBe(2);
        expect(buckets[0].signups).toBe(3);
        expect(buckets[1].signups).toBe(7);
        expect(buckets[1].end.getDate()).toBe(10);
    });

    it("should group by calendar month", () => {
        const buckets = toBuckets(days(45), "month");

        expect(buckets.length).toBe(2);
        expect(buckets[0].revenue).toBe(30_000);
        expect(buckets[1].revenue).toBe(15_000);
    });

    it("should write short amounts for the axis", () => {
        expect(shortAmount(500)).toBe("500");
        expect(shortAmount(12_500)).toBe("12,5k");
        expect(shortAmount(25_000)).toBe("25k");
        expect(shortAmount(1_250_000)).toBe("1,3M");
    });

    it("should give no change when there was nothing before", () => {
        expect(change(150, 100)).toBe(50);
        expect(change(10, 0)).toBeNull();
    });
});
