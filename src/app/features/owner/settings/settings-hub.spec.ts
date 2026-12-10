import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";

import { AuthService } from "../../../core/auth/auth.service";
import { ThemeService } from "../../../core/theme/theme.service";
import { MailSettingsService } from "../mail-settings.service";
import { OwnerShopService } from "../owner-shop.service";
import { ReferralAdminService } from "../referral/referral-admin.service";
import { OwnerSettings } from "./settings-hub";

describe("OwnerSettings", () => {
    async function render(twoFactorEnabled: boolean, activeSource: string) {
        await TestBed.configureTestingModule({
            imports: [OwnerSettings],
            providers: [
                provideRouter([]),
                {
                    provide: AuthService,
                    useValue: {
                        user: signal({
                            name: "Awa Traoré",
                            email: "awa@exemple.com",
                            twoFactorEnabled,
                        }),
                        logoutAsked: signal(false),
                        isOwner: () => true,
                        isAdmin: () => false,
                    },
                },
                { provide: ThemeService, useValue: { theme: signal("light"), toggle: vi.fn() } },
                {
                    provide: OwnerShopService,
                    useValue: { getSubscriptions: () => of({ enabled: true, changedAt: null }) },
                },
                { provide: MailSettingsService, useValue: { get: () => of({ activeSource }) } },
                {
                    provide: ReferralAdminService,
                    useValue: { getSignupSettings: () => of({ open: false, rate: 25 }) },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(OwnerSettings);
        await fixture.whenStable();
        fixture.detectChanges();
        return fixture.nativeElement as HTMLElement;
    }

    it("should link each group to its own screen", async () => {
        const el = await render(true, "brevo");
        const links = [...el.querySelectorAll("a.row")].map((a) => a.getAttribute("href"));

        expect(links).toContain("/owner/settings/account");
        expect(links).toContain("/owner/settings/payments");
        expect(links).toContain("/owner/settings/mail");
    });

    it("should show the state of each setting at a glance", async () => {
        const el = await render(true, "brevo");
        const text = el.textContent ?? "";

        expect(text).toContain("Protégé");
        expect(text).toContain("Ouverts");
        expect(text).toContain("Brevo");
        expect(text).toContain("Sur invitation");
    });

    it("should flag what still needs to be done", async () => {
        const el = await render(false, "none");
        const warnings = [...el.querySelectorAll(".badge-warning")].map((b) =>
            b.textContent?.trim(),
        );

        expect(warnings).toEqual(["À protéger", "Non réglé"]);
    });
});
