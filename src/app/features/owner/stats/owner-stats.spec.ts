import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";
import { LOCALE_ID } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { ActivatedRoute, convertToParamMap, provideRouter } from "@angular/router";
import { of, throwError } from "rxjs";

import { AuthService } from "../../../core/auth/auth.service";
import { OwnedShop, PlatformOverview } from "../owned-shop.model";
import { OwnerShopService } from "../owner-shop.service";
import { lastPeriod } from "../period";
import { OwnerStats } from "./owner-stats";

registerLocaleData(localeFr);

const overview = (changes: Partial<PlatformOverview> = {}): PlatformOverview => ({
    from: null,
    to: null,
    days: 30,
    revenue: 28500,
    previous_revenue: 5000,
    signups: 4,
    previous_signups: 4,
    new_paying: 1,
    trials_ended: 4,
    trials_converted: 1,
    churned: 2,
    daily: [
        { day: "2026-12-09", revenue: 23500, signups: 0 },
        { day: "2026-12-10", revenue: 5000, signups: 4 },
    ],
    top_paying: [{ shop_id: 1, name: "Awa Bazin", amount: 28500, payments: 4 }],
    ...changes,
});

const shop = (id: number, name: string, paidUntil: string | null): OwnedShop =>
    ({
        id,
        name,
        status: "ACTIVE",
        created_at: "2026-11-01T10:00:00Z",
        deleted_at: null,
        trial_ends_at: null,
        paid_until: paidUntil,
        access_ends_at: paidUntil ? "2099-01-01T00:00:00Z" : null,
        city: null,
        admin_name: null,
        admin_email: null,
    }) as OwnedShop;

describe("OwnerStats", () => {
    async function setup(
        options: { getOverview?: () => unknown; tab?: string; shops?: OwnedShop[] } = {},
    ) {
        const getOverview = vi.fn(options.getOverview ?? (() => of(overview())));
        const getUsage = vi.fn(() =>
            of({
                days: 30,
                rows: [
                    { shop_id: 1, day: "2026-12-09", views: 40, employee_views: 0 },
                    { shop_id: 2, day: "2026-12-10", views: 10, employee_views: 0 },
                ],
            }),
        );

        await TestBed.configureTestingModule({
            imports: [OwnerStats],
            providers: [
                provideRouter([]),
                { provide: LOCALE_ID, useValue: "fr" },
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            queryParamMap: convertToParamMap(
                                options.tab ? { onglet: options.tab } : {},
                            ),
                        },
                    },
                },
                {
                    provide: AuthService,
                    useValue: { user: () => null, isOwner: () => true, isAdmin: () => false },
                },
                {
                    provide: OwnerShopService,
                    useValue: {
                        getShops: () =>
                            of(
                                options.shops ?? [
                                    shop(1, "Awa Bazin", "2099-01-01"),
                                    shop(2, "Chez Fatou", null),
                                ],
                            ),
                        getOverview,
                        getUsage,
                        getValues: () =>
                            of({ from: null, to: null, days: 30, hosting_cost: 0, rows: [] }),
                        getPricing: () => of({ prices: { month: 5000 } }),
                        getHealth: () => of([]),
                        getDemoStats: () => of({ active: 3 }),
                    },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(OwnerStats);
        await fixture.whenStable();
        fixture.detectChanges();
        return { fixture, el: fixture.nativeElement as HTMLElement, getOverview, getUsage };
    }

    it("should show the key figures of the period", async () => {
        const { el, getOverview } = await setup();
        const text = el.textContent!;

        expect(getOverview).toHaveBeenLastCalledWith(lastPeriod(30));
        expect(text).toContain("28\u00a0500 F");
        expect(text).toContain("+23\u00a0500 F par rapport aux 30 jours d'avant");
        // Payantes : même règle que l'accueil
        expect(text).toContain("1 nouvelle sur la période");
        // 1 essai payé sur 4 finis
        expect(text).toContain("25 %");
        expect(text).toContain("1 sur 4 essais finis");
        expect(text).toContain("Autant qu'avant");
        expect(el.querySelector(".demos")!.textContent).toContain("3 démos en cours");
    });

    it("should rank the most active shops and those who paid", async () => {
        const { el } = await setup();
        const [active, paying] = Array.from(el.querySelectorAll(".rank"));

        const names = Array.from(active.querySelectorAll(".who strong")).map((n) =>
            n.textContent!.trim(),
        );
        expect(names).toEqual(["Awa Bazin", "Chez Fatou"]);
        expect(active.textContent).toContain("40 pages");
        expect(paying.textContent).toContain("Awa Bazin");
        expect(paying.textContent).toContain("4 paiements");
    });

    it("should tell apart two shops with the same name", async () => {
        const shops = [
            { ...shop(1, "Boutique Adam", "2099-01-01"), city: "Bobo" },
            { ...shop(2, "Boutique Adam", null), city: "Ouaga" },
        ];
        const { el } = await setup({ shops });
        const active = el.querySelector(".rank")!;

        expect(active.textContent).toContain("Bobo ·");
        expect(active.textContent).toContain("Ouaga ·");
    });

    it("should reload the figures when the period changes", async () => {
        const { fixture, el, getOverview, getUsage } = await setup();
        const select = el.querySelector<HTMLSelectElement>(".period-select select")!;

        select.value = "7";
        select.dispatchEvent(new Event("change"));
        await fixture.whenStable();

        expect(getOverview).toHaveBeenLastCalledWith(lastPeriod(7));
        expect(getUsage).toHaveBeenLastCalledWith(lastPeriod(7));
    });

    it("should switch the chart between money and sign-ups", async () => {
        const { fixture, el } = await setup();
        const [money, signups] = Array.from(
            el.querySelectorAll<HTMLButtonElement>(".switch button"),
        );

        expect(money.getAttribute("aria-pressed")).toBe("true");
        expect(el.querySelector(".plot")!.getAttribute("aria-label")).toContain("Argent encaissé");

        signups.click();
        fixture.detectChanges();

        expect(el.querySelector(".plot")!.getAttribute("aria-label")).toBe(
            "Boutiques inscrites par jour : 0, 4",
        );
    });

    it("should offer to retry when the figures fail to load", async () => {
        let calls = 0;
        const { fixture, el } = await setup({
            getOverview: () => {
                calls += 1;
                return calls === 1 ? throwError(() => new Error("hors ligne")) : of(overview());
            },
        });

        expect(el.textContent).toContain("Impossible de charger les statistiques.");

        (el.querySelector("app-load-error button") as HTMLButtonElement).click();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(el.textContent).toContain("28\u00a0500 F");
    });

    it("should open the health tab from the address, without a period", async () => {
        const { el } = await setup({ tab: "sante" });

        expect(el.querySelector(".tab.selected")!.textContent!.trim()).toBe("Santé");
        expect(el.querySelector("app-period-picker")).toBeNull();
        expect(el.querySelector("app-health-panel")).not.toBeNull();
    });
});
