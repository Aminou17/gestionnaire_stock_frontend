import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";
import { afterEach, describe, expect, it } from "vitest";

import { ShopDatePipe } from "./pipes/shop-date.pipe";
import { setShopTimeZone, shopFormatDate, zoneOffsetAt } from "./shop-time";
import { TestBed } from "@angular/core/testing";
import { LOCALE_ID } from "@angular/core";

registerLocaleData(localeFr);

describe("heure de la boutique", () => {
    afterEach(() => setShopTimeZone(null));

    it("donne le décalage du fuseau à un instant précis, heure d'été comprise", () => {
        expect(zoneOffsetAt("Africa/Ouagadougou", new Date("2026-12-05T12:00:00Z"))).toBe("+0000");
        expect(zoneOffsetAt("Africa/Lagos", new Date("2026-12-05T12:00:00Z"))).toBe("+0100");
        expect(zoneOffsetAt("Europe/Paris", new Date("2026-07-01T12:00:00Z"))).toBe("+0200");
        expect(zoneOffsetAt("America/New_York", new Date("2026-12-05T12:00:00Z"))).toBe("-0500");
        expect(zoneOffsetAt("Asia/Kolkata", new Date("2026-12-05T12:00:00Z"))).toBe("+0530");
    });

    it("affiche une vente à l'heure de la boutique, pas de l'appareil", () => {
        const sale = "2026-12-05T23:30:00Z";
        expect(shopFormatDate(sale, "d MMM HH:mm", "fr", "Africa/Ouagadougou")).toBe("5 déc. 23:30");
        expect(shopFormatDate(sale, "d MMM HH:mm", "fr", "Africa/Lagos")).toBe("6 déc. 00:30");
    });

    it("garde la bonne minute quand l'heure a des secondes", () => {
        expect(zoneOffsetAt("Africa/Ouagadougou", new Date("2026-12-08T07:17:43.277Z"))).toBe("+0000");
        expect(shopFormatDate("2026-12-08T07:17:43.277Z", "HH:mm", "fr", "Africa/Ouagadougou")).toBe("07:17");
        expect(shopFormatDate("2026-12-08T07:17:59.999Z", "HH:mm", "fr", "Africa/Lagos")).toBe("08:17");
    });

    it("ne décale jamais un jour sans heure", () => {
        expect(shopFormatDate("2026-12-05", "d MMMM y", "fr", "America/New_York")).toBe("5 décembre 2026");
        expect(shopFormatDate("2026-12-05", "d MMMM y", "fr", "Pacific/Kiritimati")).toBe("5 décembre 2026");
    });

    it("le pipe date suit le fuseau publié et se recalcule quand il change", () => {
        TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: "fr" }] });
        const pipe = TestBed.runInInjectionContext(() => new ShopDatePipe());
        const sale = "2026-12-05T23:30:00Z";
        setShopTimeZone("Africa/Ouagadougou");
        expect(pipe.transform(sale, "HH:mm")).toBe("23:30");
        setShopTimeZone("Africa/Lagos");
        expect(pipe.transform(sale, "HH:mm")).toBe("00:30");
        expect(pipe.transform(null, "HH:mm")).toBeNull();
    });
});
