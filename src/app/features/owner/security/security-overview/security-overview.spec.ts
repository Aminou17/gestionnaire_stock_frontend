import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";

import { SecurityOverview } from "./security-overview";
import { SecurityService } from "../security.service";

const overview = (failedLogins24h: number, lockedAccounts: number, topAccountFailures24h = 0) => ({
    failedLogins24h,
    failedLogins7d: 9,
    accessDenied7d: 2,
    lockedAccounts,
    topAccountFailures24h,
    topShops: [{ id: 1, name: "Chez Adam", failed_logins: 4, access_denied: 1 }],
    daily: [{ day: "2026-11-20", failed_logins: 4, access_denied: 1 }],
});

const render = async (data: ReturnType<typeof overview>) => {
    await TestBed.configureTestingModule({
        imports: [SecurityOverview],
        providers: [
            provideRouter([]),
            { provide: SecurityService, useValue: { getOverview: () => of(data) } },
        ],
    }).compileComponents();

    const fixture = TestBed.createComponent(SecurityOverview);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
};

describe("SecurityOverview", () => {
    it("should say everything is calm when nothing happened", async () => {
        const el = await render(overview(0, 0));

        expect(el.querySelector(".status")?.textContent).toContain("Rien d'anormal");
        expect(el.querySelector(".status.warn")).toBeNull();
    });

    it("should stay calm for a few failed logins, without anyone insisting", async () => {
        const el = await render(overview(3, 0, 2));

        expect(el.querySelector(".status.warn")).toBeNull();
        expect(el.querySelector(".status")?.textContent).toContain("3 échecs de connexion");
    });

    it("should warn about many failed logins and locked accounts", async () => {
        const el = await render(overview(12, 1, 6));

        const text = el.querySelector(".status.warn")?.textContent ?? "";
        expect(text).toContain("1 compte bloqué");
        expect(text).toContain("12 échecs de connexion en 24 heures");
        expect(text).toContain("6 échecs sur un même compte");
        expect(el.querySelectorAll(".kpi").length).toBe(4);
        expect(el.querySelector(".shop-name")?.textContent).toContain("Chez Adam");
    });

    it("should show the short day labels used on phones", async () => {
        const el = await render(overview(0, 0));

        // Une seule lettre pour le jour, puis le numéro
        expect(el.querySelector(".day-short")?.textContent?.trim()).toMatch(/^\S 20$/);
    });
});
