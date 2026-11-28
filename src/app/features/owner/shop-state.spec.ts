import { shopStateOf, stateText } from "./shop-state";

const DAY = 86_400_000;
const now = new Date(2026, 10, 28, 12, 0).getTime();
const at = (days: number) => new Date(now + days * DAY).toISOString();

const shop = (overrides: object = {}) => ({
    status: "ACTIVE" as "ACTIVE" | "SUSPENDED",
    deleted_at: null,
    trial_ends_at: null,
    paid_until: null,
    access_ends_at: null,
    ...overrides,
});

describe("shopStateOf", () => {
    it("should give free access to a shop without any date", () => {
        const state = shopStateOf(shop(), now);

        expect(state.state).toBe("free");
        expect(state.label).toBe("Accès libre");
        expect(state.tone).toBe("success");
    });

    it("should count the trial days left, in blue", () => {
        const state = shopStateOf(shop({ trial_ends_at: at(12), access_ends_at: at(12) }), now);

        expect(state.state).toBe("trial");
        expect(state.filter).toBe("trial");
        expect(stateText(state)).toBe("En essai · 12 jours");
        expect(state.tone).toBe("primary");
        expect(state.soon).toBe(false);
    });

    it("should write one day in the singular and flag a trial ending soon", () => {
        const state = shopStateOf(shop({ trial_ends_at: at(1), access_ends_at: at(1) }), now);

        expect(stateText(state)).toBe("En essai · 1 jour");
        expect(state.soon).toBe(true);
    });

    it("should show a paid shop until its last paid day", () => {
        const state = shopStateOf(
            shop({
                trial_ends_at: at(-40),
                paid_until: "2026-12-20",
                access_ends_at: new Date(2026, 11, 21).toISOString(),
            }),
            now,
        );

        expect(state.state).toBe("paid");
        expect(state.label).toBe("Payée");
        expect(state.detail).toContain("20 déc");
        expect(state.tone).toBe("success");
    });

    it("should put an ended trial in the shops to follow up", () => {
        const state = shopStateOf(shop({ trial_ends_at: at(-30), access_ends_at: at(-30) }), now);

        expect(state.state).toBe("trial_ended");
        expect(state.filter).toBe("follow_up");
        expect(state.label).toBe("Essai terminé");
        expect(state.detail).toMatch(/^depuis le/);
        expect(state.tone).toBe("warning");
        expect(state.soon).toBe(true);
    });

    it("should call a passed paid date unpaid, with the grace days left", () => {
        const state = shopStateOf(
            shop({
                trial_ends_at: at(-60),
                paid_until: "2026-11-27",
                access_ends_at: at(-1),
            }),
            now,
        );

        expect(state.state).toBe("unpaid");
        expect(state.filter).toBe("follow_up");
        expect(stateText(state)).toBe("Impayée · coupée dans 2 jours");
    });

    it("should keep counting the trial when the paid date ends before it", () => {
        const state = shopStateOf(
            shop({ trial_ends_at: at(20), paid_until: "2026-12-01", access_ends_at: at(20) }),
            now,
        );

        expect(state.state).toBe("trial");
        expect(stateText(state)).toBe("En essai · 20 jours");
    });

    it("should show a shop paid without any trial as paid, and flag it when it ends soon", () => {
        const state = shopStateOf(
            shop({ paid_until: "2026-12-02", access_ends_at: new Date(2026, 11, 3).toISOString() }),
            now,
        );

        expect(state.state).toBe("paid");
        expect(state.detail).toContain("2 déc");
        expect(state.soon).toBe(true);
    });

    it("should flag a trial ending in exactly 7 days, not in 8", () => {
        expect(shopStateOf(shop({ trial_ends_at: at(7), access_ends_at: at(7) }), now).soon).toBe(
            true,
        );
        expect(shopStateOf(shop({ trial_ends_at: at(8), access_ends_at: at(8) }), now).soon).toBe(
            false,
        );
    });

    it("should give the grace days left after a trial ends, then the end date", () => {
        const inGrace = shopStateOf(shop({ trial_ends_at: at(-1), access_ends_at: at(-1) }), now);
        const cut = shopStateOf(shop({ trial_ends_at: at(-3), access_ends_at: at(-3) }), now);

        expect(stateText(inGrace)).toBe("Essai terminé · coupée dans 2 jours");
        expect(cut.detail).toMatch(/^depuis le/);
    });

    it("should prefer suspended over any date", () => {
        const state = shopStateOf(
            shop({ status: "SUSPENDED", trial_ends_at: at(10), access_ends_at: at(10) }),
            now,
        );

        expect(state.state).toBe("suspended");
        expect(state.tone).toBe("danger");
    });

    it("should prefer deleted over suspended", () => {
        const state = shopStateOf(shop({ status: "SUSPENDED", deleted_at: at(-2) }), now);

        expect(state.state).toBe("deleted");
        expect(state.filter).toBe("deleted");
        expect(state.tone).toBe("neutral");
    });
});
