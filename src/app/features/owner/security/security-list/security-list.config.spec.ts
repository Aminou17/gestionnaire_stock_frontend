import { journalType, looksLikeIp } from "./security-list.config";

describe("security list config", () => {
    it("should show when a locked account is released and offer to unlock it", () => {
        const until = new Date(Date.now() + 12 * 60_000).toISOString();
        const rows = journalType("bloques").toRows([
            {
                id: 7,
                name: "Adam",
                email: "adam@x.com",
                role: "manager",
                shop_name: "Chez Adam",
                failed_logins: 5,
                locked_until: until,
            },
        ]);

        expect(rows[0].label).toBe("Bloqué après 5 essais");
        expect(rows[0].note).toMatch(/^Libre dans 1[12] min$/);
        expect(rows[0].unlockId).toBe(7);
        expect(journalType("bloques").grouped).toBe(false);
    });

    it("should mark a failed login from a suspicious address, with its device", () => {
        const [row] = journalType("echecs").toRows([
            {
                id: 1,
                email: "x@y.com",
                ip_address: "1.2.3.4",
                shop_id: null,
                shop_name: null,
                created_at: "2026-11-20T10:00:00Z",
                device: "Chrome · Android",
                suspicious: true,
            },
        ]);

        expect(row.tone).toBe("danger");
        expect(row.note).toBe("Adresse suspecte");
        expect(row.device).toBe("Chrome · Android");
    });

    it("should tell denied accesses and password events apart", () => {
        const base = {
            id: 1,
            details: { path: "/reports/balance" },
            email: "m@x.com",
            user_name: null,
            user_role: null,
            ip_address: "::1",
            device: null,
            shop_id: null,
            shop_name: null,
            created_at: "2026-11-20T10:00:00Z",
        };
        const [denied] = journalType("refuses").toRows([
            { ...base, action: "ACCESS_DENIED", result: "FAILURE" },
        ]);
        const [changed] = journalType("mots-de-passe").toRows([
            { ...base, action: "PASSWORD_CHANGED", result: "SUCCESS" },
        ]);

        // Un accès refusé n'est pas présenté comme une alerte
        expect(denied.tone).toBe("neutral");
        expect(denied.note).toBe("Rapports");
        expect(changed.label).toBe("Mot de passe changé");
        expect(changed.tone).toBe("success");
    });

    it("should read the shop of an owner action from the details", () => {
        const [row] = journalType("administration").toRows([
            {
                id: 2,
                action: "SHOP_SUSPENDED",
                result: "SUCCESS",
                details: { name: "Chez Awa" },
                email: "owner@x.com",
                user_name: "Proprio",
                user_role: "owner",
                ip_address: "1.1.1.1",
                device: null,
                shop_id: 3,
                shop_name: null,
                created_at: "2026-11-20T10:00:00Z",
            },
        ]);

        expect(row.shop).toBe("Chez Awa");
        expect(row.tone).toBe("warning");
    });

    it("should fall back to the whole journal for an unknown type", () => {
        expect(journalType("inconnu").value).toBe("tout");
        expect(journalType(null).params).toEqual({ type: "all" });
        expect(journalType("administration").params).toEqual({ type: "admin" });
        expect(journalType("refuses").note).toContain("page réservée");
    });

    it("should tell an IP address from an e-mail in the search", () => {
        expect(looksLikeIp("41.202")).toBe(true);
        expect(looksLikeIp("2001:db8::1")).toBe(true);
        expect(looksLikeIp("adam@x.com")).toBe(false);
        expect(looksLikeIp("cafe.be")).toBe(false);
    });
});
