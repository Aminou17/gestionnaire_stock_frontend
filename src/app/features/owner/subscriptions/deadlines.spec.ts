import { OwnedShop } from "../owned-shop.model";
import { reminderText, upcomingDeadlines } from "./deadlines";

const NOW = new Date("2026-11-28T12:00:00Z").getTime();
const inDays = (days: number) => new Date(NOW + days * 86_400_000).toISOString();

const shop = (id: number, overrides: Partial<OwnedShop> = {}): OwnedShop => ({
    id,
    name: `Boutique ${id}`,
    status: "ACTIVE",
    created_at: "2026-11-01T10:00:00Z",
    deleted_at: null,
    trial_ends_at: null,
    paid_until: null,
    access_ends_at: null,
    admin_name: "Awa",
    admin_email: null,
    phone: null,
    country: null,
    city: null,
    users_count: 1,
    employees_count: 0,
    employees: [],
    sales_last_30_days: 0,
    last_sale_at: null,
    ...overrides,
});

describe("upcomingDeadlines", () => {
    it("should keep the shops ending within 7 days and the ones to follow up, those first", () => {
        const list = upcomingDeadlines(
            [
                shop(1, { trial_ends_at: inDays(20), access_ends_at: inDays(20) }),
                shop(2, { trial_ends_at: inDays(5), access_ends_at: inDays(5) }),
                shop(3, { trial_ends_at: inDays(2), access_ends_at: inDays(2) }),
                shop(4, { trial_ends_at: inDays(-10), access_ends_at: inDays(-10) }),
                shop(5, { status: "SUSPENDED", trial_ends_at: inDays(1) }),
                shop(6),
            ],
            NOW,
        );

        expect(list.map((item) => item.shop.id)).toEqual([4, 3, 2]);
    });

    it("should prepare a WhatsApp reminder only when the shop has a phone number", () => {
        const [withPhone, withoutPhone] = upcomingDeadlines(
            [
                shop(1, {
                    trial_ends_at: inDays(2),
                    access_ends_at: inDays(2),
                    phone: "+226 66 09 90 60",
                }),
                shop(2, { trial_ends_at: inDays(3), access_ends_at: inDays(3) }),
            ],
            NOW,
        );

        expect(withPhone.whatsapp).toContain("https://wa.me/22666099060?text=");
        expect(decodeURIComponent(withPhone.whatsapp!)).toContain("se termine dans 2 jours");
        expect(withoutPhone.whatsapp).toBeNull();
    });

    it("should not write two dots after a short month in the paid reminder", () => {
        const [item] = upcomingDeadlines(
            [
                shop(1, {
                    trial_ends_at: inDays(-30),
                    paid_until: "2026-12-01",
                    access_ends_at: inDays(3),
                }),
            ],
            NOW,
        );

        const text = reminderText(item.shop, item.state);
        expect(text).toContain("est payé jusqu'au 1 déc. Souhaitez-vous");
        expect(text).not.toContain("..");
    });

    it("should word the reminder for an access that has already ended", () => {
        const [item] = upcomingDeadlines(
            [shop(1, { trial_ends_at: inDays(-10), access_ends_at: inDays(-10) })],
            NOW,
        );

        expect(reminderText(item.shop, item.state)).toBe(
            "Bonjour Awa, l'accès de Boutique 1 à Caissoro est arrivé à son terme. Souhaitez-vous continuer ?",
        );
    });
});
