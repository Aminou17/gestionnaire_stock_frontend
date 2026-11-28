import { healthReason, lastDays, usageSentence } from "./health";
import { ShopHealth } from "./owned-shop.model";

const NOW = new Date("2026-11-28T12:00:00").getTime();

const shop = (overrides: Partial<ShopHealth>): ShopHealth => ({
    shop_id: 1,
    name: "Boutique",
    health: "orange",
    days_used_7: 3,
    days_used_14: 5,
    last_sale_at: null,
    features: [],
    active_days: [],
    startup: { installed: false, products: 0, active_employees: 0, first_sale_at: null },
    device: null,
    pending: { sales: 0, since: null, too_long: false },
    ...overrides,
});

describe("health", () => {
    it("should write the number of days in plain words", () => {
        expect(usageSentence(12)).toBe("Utilisée 12 jours sur 14");
        expect(usageSentence(1)).toBe("Utilisée 1 jour sur 14");
        expect(usageSentence(0)).toBe("Aucun jour d'utilisation sur 14");
    });

    it("should explain an orange or red health by the last sale", () => {
        expect(healthReason(shop({}), NOW)).toBe("Aucune vente encore");
        expect(healthReason(shop({ last_sale_at: "2026-11-20T10:00:00" }), NOW)).toBe(
            "Pas de vente depuis 8 jours",
        );
        expect(healthReason(shop({ last_sale_at: "2026-11-27T10:00:00" }), NOW)).toBeNull();
        expect(healthReason(shop({ health: "green" }), NOW)).toBeNull();
        expect(healthReason(shop({ health: "new" }), NOW)).toBe("Inscrite depuis moins de 3 jours");
    });

    it("should list the last 14 days and mark the days used", () => {
        const days = lastDays(["2026-11-28", "2026-11-20"], 14, new Date(NOW));

        expect(days.length).toBe(14);
        expect(days[0].day).toBe("2026-11-15");
        expect(days[13]).toEqual({ day: "2026-11-28", used: true });
        expect(days.filter((d) => d.used).length).toBe(2);
    });
});
