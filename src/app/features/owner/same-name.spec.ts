import { OwnedShop } from "./owned-shop.model";
import { sameNameHints } from "./same-name";

const shop = (id: number, name: string, overrides: Partial<OwnedShop> = {}) =>
    ({
        id,
        name,
        city: null,
        admin_name: null,
        admin_email: null,
        ...overrides,
    }) as OwnedShop;

describe("sameNameHints", () => {
    it("should leave the shops with a unique name alone", () => {
        const hints = sameNameHints([shop(1, "Alpha"), shop(2, "Beta")]);

        expect(hints.size).toBe(0);
    });

    it("should use the city when it tells the shops apart", () => {
        const hints = sameNameHints([
            shop(1, "Chez Fatou", { city: "Bobo-Dioulasso" }),
            shop(2, "chez fatou ", { city: "Ouagadougou" }),
        ]);

        expect(hints.get(1)).toBe("Bobo-Dioulasso");
        expect(hints.get(2)).toBe("Ouagadougou");
    });

    it("should fall back on the administrator, then the e-mail", () => {
        const byAdmin = sameNameHints([
            shop(1, "Alpha", { city: "Ouagadougou", admin_name: "Awa" }),
            shop(2, "Alpha", { city: "Ouagadougou", admin_name: "Moussa" }),
        ]);
        const byEmail = sameNameHints([
            shop(1, "Alpha", { admin_name: "Awa", admin_email: "a@x.com" }),
            shop(2, "Alpha", { admin_name: "Awa", admin_email: "b@x.com" }),
        ]);

        expect(byAdmin.get(2)).toBe("Moussa");
        expect(byEmail.get(1)).toBe("a@x.com");
    });

    it("should show the number when nothing else differs", () => {
        const hints = sameNameHints([shop(4, "Alpha"), shop(7, "Alpha")]);

        expect(hints.get(7)).toBe("Boutique n° 7");
    });
});
