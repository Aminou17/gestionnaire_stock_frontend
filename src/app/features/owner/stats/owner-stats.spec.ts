import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";
import { LOCALE_ID } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of, throwError } from "rxjs";

import { AuthService } from "../../../core/auth/auth.service";
import { OwnerShopService } from "../owner-shop.service";
import { OwnerStats } from "./owner-stats";

registerLocaleData(localeFr);

describe("OwnerStats", () => {
    async function setup(getDemoStats: () => unknown, getMargins = vi.fn(), getUsage = vi.fn()) {
        await TestBed.configureTestingModule({
            imports: [OwnerStats],
            providers: [
                provideRouter([]),
                { provide: LOCALE_ID, useValue: "fr" },
                {
                    provide: AuthService,
                    useValue: { user: () => null, isOwner: () => true, isAdmin: () => false },
                },
                {
                    provide: OwnerShopService,
                    useValue: {
                        getShops: () => of([]),
                        getMargins,
                        getUsage,
                        getHealth: () => of([]),
                        getDemoStats,
                    },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(OwnerStats);
        await fixture.whenStable();
        fixture.detectChanges();
        return fixture;
    }

    it("should load the margins and the activity for the chosen period", async () => {
        const getMargins = vi.fn((days: number) => of({ days, rows: [] }));
        const getUsage = vi.fn((days: number) => of({ days, rows: [] }));

        const fixture = await setup(
            () => of({ active: 3, convertedThisWeek: 1 }),
            getMargins,
            getUsage,
        );
        const el = fixture.nativeElement as HTMLElement;

        expect(el.textContent).toContain("Marge par boutique");
        expect(el.textContent).toContain("Activité des boutiques");
        expect(getMargins).toHaveBeenLastCalledWith(30);
        // Les démos ne sont qu'un petit compteur en bas
        expect(el.querySelector(".demos")!.textContent).toContain("3 démos en cours");

        // 7 jours : les deux tableaux suivent la même période
        (el.querySelectorAll(".period")[0] as HTMLButtonElement).click();
        await fixture.whenStable();

        expect(getMargins).toHaveBeenLastCalledWith(7);
        expect(getUsage).toHaveBeenLastCalledWith(7);
    });

    it("should offer to retry when the demo counter fails to load", async () => {
        let calls = 0;
        const fixture = await setup(
            () => {
                calls += 1;
                return calls === 1
                    ? throwError(() => new Error("hors ligne"))
                    : of({ active: 2, convertedThisWeek: 0 });
            },
            vi.fn(() => of({ days: 30, rows: [] })),
            vi.fn(() => of({ days: 30, rows: [] })),
        );
        const el = fixture.nativeElement as HTMLElement;

        expect(el.querySelector(".demos")!.textContent).toContain(
            "Impossible de charger les démos",
        );

        (el.querySelector(".demos .retry") as HTMLButtonElement).click();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(el.querySelector(".demos")!.textContent).toContain("2 démos en cours");
    });
});
