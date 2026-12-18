import { agoLabel, eventLabel, pageLabel, placeLabel, rate } from "./visitor-labels";

describe("visitor labels", () => {
    it("should name the place with the city, else the region, then the country", () => {
        expect(placeLabel({ city: "Ouagadougou", region: "Centre", country: "BF" })).toBe(
            "Ouagadougou, Burkina Faso",
        );
        expect(placeLabel({ city: null, region: "Dakar", country: "SN" })).toBe("Dakar, Sénégal");
        expect(placeLabel({ city: null, region: null, country: null })).toBe("Lieu inconnu");
    });

    it("should give public pages a readable name and highlight the signup page", () => {
        expect(pageLabel("/register")).toBe("Créer son commerce");
        expect(pageLabel("/autre")).toBe("/autre");
        expect(eventLabel({ kind: "page", path: "/register", at: "" }).tone).toBe("warning");
        expect(eventLabel({ kind: "shop_created", path: null, at: "" }).label).toBe(
            "A créé son commerce",
        );
    });

    it("should say how long ago, and give a share only when someone came", () => {
        const now = Date.parse("2026-12-10T12:00:00Z");
        expect(agoLabel("2026-12-10T11:55:00Z", now)).toBe("il y a 5 min");
        expect(agoLabel("2026-12-10T09:00:00Z", now)).toBe("il y a 3 h");
        expect(agoLabel("2026-12-09T09:00:00Z", now)).toBe("hier");
        expect(rate(1, 4)).toBe("25 %");
        expect(rate(0, 0)).toBeNull();
    });
});
