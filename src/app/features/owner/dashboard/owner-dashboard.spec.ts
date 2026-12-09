import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { provideHttpClient } from "@angular/common/http";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";

import { AuthService } from "../../../core/auth/auth.service";
import { API_URL } from "../../../core/api.config";
import { OwnerDashboard } from "./owner-dashboard";

const shop = (id: number, name: string, status: string) => ({
    id,
    name,
    status,
    created_at: `2026-11-0${id}T10:00:00Z`,
    deleted_at: null as string | null,
    trial_ends_at: null as string | null,
    paid_until: null as string | null,
    access_ends_at: null as string | null,
});

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

const render = async (shops: object[], health: object[] = []) => {
    await TestBed.configureTestingModule({
        imports: [OwnerDashboard],
        providers: [
            provideRouter([]),
            provideHttpClient(),
            provideHttpClientTesting(),
            {
                provide: AuthService,
                useValue: {
                    user: signal({ name: "Awa Traoré" }),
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
    http.expectOne(`${API_URL}/shops/stats/revenue`).flush({
        this_month: 30000,
        last_month: 12000,
    });
    http.expectOne(`${API_URL}/shops/stats/health`).flush(health);
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const text = (el.textContent ?? "").replace(/\s+/g, " ");
    return { page: fixture.componentInstance, text, el };
};

describe("OwnerDashboard", () => {
    it("should show the money collected compared with last month, not the shops' margin", async () => {
        const { text } = await render([shop(1, "Alpha", "ACTIVE")]);

        expect(text).toContain("Accueil");
        expect(text).toContain("Encaissé ce mois");
        expect(text).toContain("30 000 F");
        expect(text).toContain("+18 000 F par rapport au mois dernier");
        expect(text).not.toContain("Marge");
    });

    it("should say there is nothing to do when every shop is fine", async () => {
        const { page, text, el } = await render([
            {
                ...shop(1, "Alpha", "ACTIVE"),
                trial_ends_at: inDays(20),
                access_ends_at: inDays(20),
            },
        ]);

        expect(page.todo().length).toBe(0);
        expect(el.querySelectorAll(".notice").length).toBe(0);
        expect(text).toContain("Aucune échéance dans les 7 jours");
    });

    it("should group the shops to follow up and the trials ending soon, most urgent first", async () => {
        const { page, el } = await render([
            { ...shop(1, "Alpha", "ACTIVE"), trial_ends_at: inDays(3), access_ends_at: inDays(3) },
            { ...shop(2, "Beta", "ACTIVE"), trial_ends_at: inDays(2), access_ends_at: inDays(2) },
            {
                ...shop(3, "Gamma", "ACTIVE"),
                trial_ends_at: inDays(-30),
                access_ends_at: inDays(-30),
            },
        ]);

        expect(page.todo().map((item) => item.label)).toEqual([
            "1 boutique à relancer",
            "2 essais se terminent dans les 7 jours",
        ]);
        // Un bandeau par sujet, jamais un bandeau par boutique
        expect(el.querySelectorAll(".notice").length).toBe(2);
        // Les échéances proches : la plus proche d'abord
        expect(page.endingSoon().map((row) => row.shop.name)).toEqual(["Beta", "Alpha"]);
    });

    it("should leave suspended and deleted shops out of the numbers and the list", async () => {
        const { page } = await render([
            {
                ...shop(1, "Alpha", "ACTIVE"),
                paid_until: "2099-01-01",
                access_ends_at: inDays(400),
            },
            shop(2, "Beta", "SUSPENDED"),
            { ...shop(3, "Gamma", "ACTIVE"), deleted_at: "2026-11-20T10:00:00Z" },
            {
                ...shop(4, "Delta", "ACTIVE"),
                trial_ends_at: inDays(10),
                access_ends_at: inDays(10),
            },
        ]);

        expect(page.paid()).toBe(1);
        expect(page.trial()).toBe(1);
        expect(page.followUp()).toBe(0);
        expect(page.todo().length).toBe(0);
    });

    it("should count the almost unused shops in a single line", async () => {
        const { page } = await render(
            [shop(1, "Alpha", "ACTIVE")],
            [
                { shop_id: 1, name: "Alpha", health: "red", days_used_14: 1 },
                { shop_id: 2, name: "Beta", health: "red", days_used_14: 0 },
                { shop_id: 3, name: "Gamma", health: "green", days_used_14: 12 },
            ],
        );

        expect(page.todo().map((item) => item.label)).toEqual([
            "2 boutiques presque plus utilisées",
        ]);
    });

    it("should list the latest shops first", async () => {
        const { page } = await render([
            shop(1, "Alpha", "ACTIVE"),
            shop(3, "Gamma", "ACTIVE"),
            shop(2, "Beta", "ACTIVE"),
        ]);

        expect(page.latest().map((row) => row.shop.name)).toEqual(["Gamma", "Beta", "Alpha"]);
    });
});
