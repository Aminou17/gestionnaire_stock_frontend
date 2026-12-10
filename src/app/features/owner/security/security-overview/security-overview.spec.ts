import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";

import { AuthService } from "../../../../core/auth/auth.service";
import { SecurityOverview } from "./security-overview";
import { SecurityService } from "../security.service";

interface Options {
    failed?: number;
    locked?: number;
    perAccount?: number;
    twoFactor?: boolean;
    sessions?: number;
}

const overview = ({
    failed = 0,
    locked = 0,
    perAccount = 0,
    twoFactor = true,
    sessions = 1,
}: Options) => ({
    failedLogins24h: failed,
    failedLogins7d: failed,
    accessDenied7d: 2,
    lockedAccounts: locked,
    topAccountFailures24h: perAccount,
    topShops: [],
    daily: [{ day: "2026-11-20", failed_logins: failed, access_denied: 1 }],
    account: { twoFactorEnabled: twoFactor, sessions, lastActiveAt: null },
});

const recent = {
    data: [
        {
            id: 1,
            action: "AUTH_LOGIN_FAILED",
            result: "FAILURE",
            details: {},
            email: "x@test.com",
            user_name: null,
            user_role: null,
            ip_address: "1.2.3.4",
            device: "Chrome · Android",
            shop_id: 1,
            shop_name: "Chez Adam",
            created_at: "2026-11-20T10:00:00Z",
        },
    ],
    pagination: { page: 1, limit: 6, total: 1, totalPages: 1 },
};

const endOtherSessions = vi.fn(() => of({ ended: 2 }));

const render = async (options: Options) => {
    await TestBed.configureTestingModule({
        imports: [SecurityOverview],
        providers: [
            provideRouter([]),
            {
                provide: SecurityService,
                useValue: {
                    getOverview: () => of(overview(options)),
                    getRecent: () => of(recent),
                    endOtherSessions,
                },
            },
            { provide: AuthService, useValue: { refreshToken: "jeton" } },
        ],
    }).compileComponents();

    const fixture = TestBed.createComponent(SecurityOverview);
    await fixture.whenStable();
    return fixture;
};

const text = (el: HTMLElement, selector: string) => el.querySelector(selector)?.textContent ?? "";

describe("SecurityOverview", () => {
    it("should say everything is in order when all four points are green", async () => {
        const el = (await render({})).nativeElement as HTMLElement;

        expect(text(el, ".status h2")).toContain("Tout est en ordre");
        expect(el.querySelector(".status")?.getAttribute("data-tone")).toBe("success");
        expect(el.querySelectorAll(".check").length).toBe(4);
        expect(el.querySelectorAll(".ok").length).toBe(4);
    });

    it("should ask to turn on two-factor authentication when it is off", async () => {
        const el = (await render({ twoFactor: false })).nativeElement as HTMLElement;

        expect(text(el, ".status h2")).toContain("1 point à vérifier");
        const link = el.querySelector<HTMLAnchorElement>(".check-action a.btn-primary");
        expect(link?.textContent).toContain("Activer");
        expect(link?.getAttribute("href")).toBe("/owner/settings/account");
    });

    it("should stay calm for a few failed logins, and turn red when someone insists", async () => {
        let el = (await render({ failed: 3, perAccount: 2 })).nativeElement as HTMLElement;
        expect(text(el, ".checks")).toContain("3 en 24 heures, rien d'anormal");

        TestBed.resetTestingModule();
        el = (await render({ failed: 12, perAccount: 6, locked: 1 })).nativeElement as HTMLElement;
        expect(el.querySelector(".status")?.getAttribute("data-tone")).toBe("danger");
        expect(text(el, ".checks")).toContain("dont 6 sur un même compte");
        expect(text(el, ".checks")).toContain("1 compte bloqué");
    });

    it("should list recent activity with the device", async () => {
        const el = (await render({})).nativeElement as HTMLElement;

        expect(text(el, ".events")).toContain("Connexion échouée");
        expect(text(el, ".events")).toContain("x@test.com · Chez Adam");
        expect(text(el, ".events")).toContain("Chrome · Android");
    });

    it("should end the other sessions with the password and keep this device", async () => {
        const fixture = await render({ sessions: 3 });
        const el = fixture.nativeElement as HTMLElement;
        const component = fixture.componentInstance;
        const dialog = el.querySelector<HTMLDialogElement>("dialog")!;
        dialog.showModal = vi.fn();
        dialog.close = vi.fn();

        expect(text(el, ".checks")).toContain("Cet appareil et 2 autres sont connectés");

        component.openSessions();
        component.endOtherSessions(new Event("submit"));
        expect(component.endError()).toBe("Saisissez votre mot de passe.");
        expect(endOtherSessions).not.toHaveBeenCalled();

        component.password.set("secret");
        component.endOtherSessions(new Event("submit"));
        expect(endOtherSessions).toHaveBeenCalledWith("secret", "jeton");
    });
});
