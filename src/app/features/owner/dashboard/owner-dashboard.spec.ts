import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { provideHttpClient } from "@angular/common/http";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";

import { AuthService } from "../../../core/auth/auth.service";
import { API_URL } from "../../../core/api.config";
import { OwnerDashboard } from "./owner-dashboard";

const shop = (id: number, name: string, status: string, sales: number) => ({
    id,
    name,
    status,
    created_at: `2026-11-0${id}T10:00:00Z`,
    deleted_at: null as string | null,
    trial_ends_at: null,
    paid_until: null,
    access_ends_at: null,
    sales_last_30_days: sales,
});

describe("OwnerDashboard", () => {
    it("should count the shops and flag the suspended ones", async () => {
        await TestBed.configureTestingModule({
            imports: [OwnerDashboard],
            providers: [
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: AuthService,
                    useValue: {
                        user: signal({ name: "Yabré" }),
                        isOwner: () => true,
                        isAdmin: () => false,
                    },
                },
            ],
        }).compileComponents();

        const http = TestBed.inject(HttpTestingController);
        const fixture = TestBed.createComponent(OwnerDashboard);
        fixture.detectChanges();

        http.expectOne(`${API_URL}/shops`).flush([
            shop(1, "Alpha", "ACTIVE", 4),
            shop(2, "Beta", "SUSPENDED", 6),
        ]);
        http.expectOne(`${API_URL}/security/overview`).flush({
            failedLogins24h: 0,
            lockedAccounts: 0,
            failedLogins7d: 0,
            deniedAccess7d: 0,
            daily: [],
            topShops: [],
        });
        http.expectOne((r) => r.url === `${API_URL}/shops/stats/margins`).flush({
            days: 30,
            rows: [
                {
                    shop_id: 1,
                    name: "Alpha",
                    sales_count: 4,
                    revenue: 100000,
                    cost: 70000,
                    margin: 30000,
                    margin_rate: 30,
                },
                {
                    shop_id: 2,
                    name: "Beta",
                    sales_count: 0,
                    revenue: 0,
                    cost: 0,
                    margin: 0,
                    margin_rate: null,
                },
            ],
        });
        http.expectOne(`${API_URL}/shops/stats/health`).flush([]);
        await fixture.whenStable();
        fixture.detectChanges();

        const text = ((fixture.nativeElement as HTMLElement).textContent ?? "").replace(/\s/g, " ");
        expect(text).toContain("Bonjour Yabré");
        expect(text).toContain("Suspendue");
        expect(text).not.toContain("Sécurité");
        expect(fixture.componentInstance.total()).toBe(2);
        // La marge du mois en chiffre clé ; le détail par boutique est dans Statistiques
        expect(text).toContain("30 000 F");
        expect(text).not.toContain("Marge par boutique");
        expect(text).not.toContain("Activité des boutiques");
    });

    const renderWatch = async (shops: object[], health: object[] = []) => {
        await TestBed.configureTestingModule({
            imports: [OwnerDashboard],
            providers: [
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: AuthService,
                    useValue: {
                        user: signal({ name: "Yabré" }),
                        isOwner: () => true,
                        isAdmin: () => false,
                    },
                },
            ],
        }).compileComponents();

        const http = TestBed.inject(HttpTestingController);
        const fixture = TestBed.createComponent(OwnerDashboard);
        fixture.detectChanges();

        http.expectOne(`${API_URL}/shops`).flush(shops);
        http.expectOne(`${API_URL}/security/overview`).flush({
            failedLogins24h: 0,
            lockedAccounts: 0,
            failedLogins7d: 0,
            deniedAccess7d: 0,
            daily: [],
            topShops: [],
        });
        http.match((r) => r.url === `${API_URL}/shops/stats/margins`).forEach((req) =>
            req.flush({ days: 30, rows: [] }),
        );
        http.match(`${API_URL}/shops/stats/health`).forEach((req) => req.flush(health));
        await fixture.whenStable();
        fixture.detectChanges();

        return fixture;
    };

    const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

    it("should say nothing to report when every shop is fine", async () => {
        const fixture = await renderWatch([
            {
                ...shop(1, "Alpha", "ACTIVE", 4),
                trial_ends_at: inDays(20),
                access_ends_at: inDays(20),
            },
        ]);
        const text = (fixture.nativeElement as HTMLElement).textContent ?? "";

        expect(fixture.componentInstance.toWatch().length).toBe(0);
        expect(text).toContain("Rien à signaler");
    });

    it("should list a trial ending soon and an ended access, not a healthy shop", async () => {
        const fixture = await renderWatch([
            {
                ...shop(1, "Alpha", "ACTIVE", 4),
                trial_ends_at: inDays(20),
                access_ends_at: inDays(20),
            },
            {
                ...shop(2, "Beta", "ACTIVE", 1),
                trial_ends_at: inDays(3),
                access_ends_at: inDays(3),
            },
            {
                ...shop(3, "Gamma", "ACTIVE", 0),
                trial_ends_at: inDays(-30),
                access_ends_at: inDays(-30),
            },
        ]);
        const text = (fixture.nativeElement as HTMLElement).textContent ?? "";

        // Les boutiques à relancer passent avant celles dont l'essai se termine
        expect(fixture.componentInstance.toWatch().map((item) => item.shop.name)).toEqual([
            "Gamma",
            "Beta",
        ]);
        expect(text).toContain("Essai terminé");
        expect(text).not.toContain("Rien à signaler");
    });

    it("should show at most five shops to watch", async () => {
        const fixture = await renderWatch(
            [1, 2, 3, 4, 5, 6, 7].map((id) => shop(id, `Boutique ${id}`, "SUSPENDED", 0)),
        );

        expect(fixture.componentInstance.toWatch().length).toBe(5);
    });

    it("should leave the deleted shops out of the numbers and the shops to watch", async () => {
        const fixture = await renderWatch([
            shop(1, "Alpha", "ACTIVE", 0),
            {
                ...shop(2, "Beta", "SUSPENDED", 0),
                deleted_at: "2026-11-20T10:00:00Z",
            },
            {
                ...shop(3, "Gamma", "ACTIVE", 0),
                trial_ends_at: inDays(-30),
                access_ends_at: inDays(-30),
            },
            {
                ...shop(4, "Delta", "ACTIVE", 0),
                trial_ends_at: inDays(10),
                access_ends_at: inDays(10),
            },
        ]);
        const page = fixture.componentInstance;

        expect(page.total()).toBe(3);
        expect(page.trial()).toBe(1);
        expect(page.followUp()).toBe(1);
        expect(page.toWatch().map((item) => item.shop.name)).toEqual(["Gamma"]);
    });

    it("should add the almost unused shops after the shops to follow up, once each", async () => {
        const fixture = await renderWatch(
            [shop(1, "Alpha", "ACTIVE", 0), shop(2, "Beta", "SUSPENDED", 0)],
            [
                { shop_id: 2, name: "Beta", health: "red", days_used_14: 0 },
                { shop_id: 1, name: "Alpha", health: "red", days_used_14: 1 },
                { shop_id: 3, name: "Gamma", health: "green", days_used_14: 12 },
            ],
        );
        const page = fixture.componentInstance;

        // Beta est déjà listée comme suspendue
        expect(page.almostUnused().map((s) => s.name)).toEqual(["Alpha"]);

        const text = (fixture.nativeElement as HTMLElement).textContent ?? "";
        expect(text).toContain("Presque plus utilisée");
        expect(text).toContain("1 j / 14");
        expect(text).not.toContain("Gamma");
    });
});
