import { timeZoneGroups, zoneCity, zoneOffset, zoneTime } from "./time-zones";

describe("time-zones", () => {
    it("range les fuseaux par continent, l'Afrique d'abord", () => {
        const groups = timeZoneGroups();
        expect(groups[0].label).toBe("Afrique");
        expect(groups[0].zones.some((z) => z.value === "Africa/Ouagadougou")).toBe(true);
    });

    it("ajoute un fuseau enregistré absent de la liste de l'appareil", () => {
        const groups = timeZoneGroups(["Asia/Calcutta"]);
        const asia = groups.find((g) => g.label === "Asie")!;
        expect(asia.zones.some((z) => z.value === "Asia/Calcutta")).toBe(true);
    });

    it("affiche la ville, le décalage et l'heure", () => {
        const winter = new Date("2026-01-15T12:00:00Z");
        expect(zoneCity("America/Port_of_Spain")).toBe("Port of Spain");
        expect(zoneOffset("Europe/Paris", winter)).toBe("UTC+1");
        expect(zoneOffset("Africa/Ouagadougou", winter)).toBe("UTC+0");
        expect(zoneTime("Europe/Paris", winter)).toBe("13:00");
    });
});
