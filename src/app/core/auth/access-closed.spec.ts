import { Access, isAccessClosed } from "./auth.service";

describe("isAccessClosed", () => {
    const open: Access = { state: "paid", endsAt: null, daysLeft: 20, blocked: false };

    it("should close the shop when the access has ended", () => {
        expect(isAccessClosed({ ...open, state: "ended", blocked: true })).toBe(true);
    });

    it("should close the shop for an extra account while the shop is in Solo", () => {
        expect(
            isAccessClosed({
                ...open,
                plan: { chosen: "SOLO", current: "SOLO", allowed: false },
            }),
        ).toBe(true);
    });

    it("should leave it open otherwise, and for the owner who has no access", () => {
        expect(isAccessClosed(open)).toBe(false);
        expect(
            isAccessClosed({ ...open, plan: { chosen: "SOLO", current: "SOLO", allowed: true } }),
        ).toBe(false);
        expect(isAccessClosed(null)).toBe(false);
    });
});
