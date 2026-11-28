import { securityAlerts } from "./security-alert";

const figures = (
    failedLogins24h: number,
    lockedAccounts: number,
    topAccountFailures24h: number,
) => ({
    failedLogins24h,
    lockedAccounts,
    topAccountFailures24h,
});

describe("securityAlerts", () => {
    it("should stay calm under the thresholds", () => {
        expect(securityAlerts(figures(9, 0, 5))).toEqual([]);
    });

    it("should alert from 10 failed logins in 24 hours", () => {
        expect(securityAlerts(figures(10, 0, 2))).toEqual(["10 échecs de connexion en 24 heures"]);
    });

    it("should alert for a locked account", () => {
        expect(securityAlerts(figures(0, 1, 0))).toEqual(["1 compte bloqué"]);
    });

    it("should alert when one account gets more than 5 failures", () => {
        expect(securityAlerts(figures(6, 0, 6))).toEqual(["6 échecs sur un même compte"]);
    });
});
