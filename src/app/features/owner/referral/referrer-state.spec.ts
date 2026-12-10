import { Referrer } from "./referral.model";
import { businessDaysSince, initials, referrerState } from "./referrer-state";

const referrer = (extra: Partial<Referrer> = {}) =>
    ({
        firstName: "Awa",
        lastName: "Ouédraogo",
        status: "ACTIVE",
        hasPassword: true,
        ...extra,
    }) as Referrer;

describe("referrerState", () => {
    it("should tell active, invited and suspended referrers apart", () => {
        expect(referrerState(referrer()).label).toBe("Actif");
        expect(referrerState(referrer({ hasPassword: false })).label).toBe("Invitation en attente");
        expect(referrerState(referrer({ status: "SUSPENDED", hasPassword: false })).label).toBe(
            "Suspendu",
        );
    });

    it("should build the initials", () => {
        expect(initials(referrer())).toBe("AO");
    });
});

describe("businessDaysSince", () => {
    it("should skip the week-end", () => {
        // Vendredi 4 décembre 2026, puis mardi 8 : lundi et mardi seulement
        const friday = new Date(2026, 11, 4, 10);
        const tuesday = new Date(2026, 11, 8, 9);

        expect(businessDaysSince(friday, tuesday)).toBe(2);
    });

    it("should count nothing on the same day", () => {
        const day = new Date(2026, 11, 9, 8);
        expect(businessDaysSince(day, new Date(2026, 11, 9, 20))).toBe(0);
    });
});
