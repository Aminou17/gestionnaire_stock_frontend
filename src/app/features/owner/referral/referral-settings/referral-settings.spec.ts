import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";
import { LOCALE_ID } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { of } from "rxjs";

import { AuthService } from "../../../../core/auth/auth.service";
import { ReferrerSignupStatus } from "../../../referrer/referrer-signup-status.service";
import { PayoutSettings, ReferrerSignupSettings } from "../referral.model";
import { ReferralAdminService } from "../referral-admin.service";
import { ReferralSettings } from "./referral-settings";

registerLocaleData(localeFr);

describe("ReferralSettings", () => {
    beforeEach(() => {
        HTMLDialogElement.prototype.showModal = function () {
            this.setAttribute("open", "");
        };
        HTMLDialogElement.prototype.close = function () {
            this.removeAttribute("open");
        };
    });

    const render = async (signup: ReferrerSignupSettings, payout: PayoutSettings | null) => {
        const setSignupOpen = vi.fn((open: boolean) => of({ ...signup, open }));
        const setSignupRate = vi.fn((rate: number) => of({ ...signup, rate }));
        const reload = vi.fn();

        await TestBed.configureTestingModule({
            imports: [ReferralSettings],
            providers: [
                { provide: LOCALE_ID, useValue: "fr" },
                { provide: AuthService, useValue: { user: () => null } },
                {
                    provide: ReferralAdminService,
                    useValue: { getSignupSettings: () => of(signup), setSignupOpen, setSignupRate },
                },
                { provide: ReferrerSignupStatus, useValue: { reload } },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(ReferralSettings);
        fixture.componentRef.setInput("payoutSettings", payout);
        await fixture.whenStable();
        fixture.detectChanges();

        const el = fixture.nativeElement as HTMLElement;
        return { fixture, el, setSignupOpen, setSignupRate, reload };
    };

    const typePassword = (el: HTMLElement, dialogSelector: string) => {
        const input = el.querySelector<HTMLInputElement>(
            `${dialogSelector} input[name="confirmPassword"]`,
        )!;
        input.value = "secret";
        input.dispatchEvent(new Event("input"));
    };

    it("should show the closed signup, the rate and manual payouts", async () => {
        const { el } = await render(
            { open: false, rate: 25, changedAt: null },
            { provider: null, auto: false, balances: null },
        );

        expect(el.querySelector("[role=switch]")!.getAttribute("aria-checked")).toBe("false");
        expect(el.textContent).toContain("Fermée");
        expect(el.textContent).toContain("25 %");
        expect(el.textContent).toContain("Versement à la main");
        expect(el.textContent).not.toContain("Envoi automatique");
    });

    it("should open the signup only with the password", async () => {
        const { fixture, el, setSignupOpen, reload } = await render(
            { open: false, rate: 25, changedAt: null },
            null,
        );

        el.querySelector<HTMLButtonElement>("[role=switch]")!.click();
        fixture.detectChanges();
        expect(el.querySelector("app-secure-confirm dialog")!.hasAttribute("open")).toBe(true);

        // Sans mot de passe : rien ne part
        el.querySelector<HTMLFormElement>("app-secure-confirm form")!.dispatchEvent(
            new Event("submit"),
        );
        fixture.detectChanges();
        expect(setSignupOpen).not.toHaveBeenCalled();
        expect(el.querySelector("app-secure-confirm [role=alert]")).not.toBeNull();

        typePassword(el, "app-secure-confirm");
        el.querySelector<HTMLFormElement>("app-secure-confirm form")!.dispatchEvent(
            new Event("submit"),
        );
        await fixture.whenStable();
        fixture.detectChanges();

        expect(setSignupOpen).toHaveBeenCalledWith(true, "secret");
        expect(reload).toHaveBeenCalled();
        expect(el.textContent).toContain("Ouverte");
    });

    it("should change the rate of new referrers with the password", async () => {
        const { fixture, el, setSignupRate } = await render(
            { open: true, rate: 25, changedAt: null },
            null,
        );

        const buttons = el.querySelectorAll<HTMLButtonElement>(".item");
        buttons[1].click();
        fixture.detectChanges();

        const rate = el.querySelector<HTMLInputElement>("app-rate-dialog input[name=rate]")!;
        rate.value = "15";
        rate.dispatchEvent(new Event("input"));
        await fixture.whenStable();
        fixture.detectChanges();

        // Le résultat se voit avant de valider
        expect(el.querySelector("app-rate-dialog .example")!.textContent).toContain("750");

        typePassword(el, "app-rate-dialog");
        el.querySelector<HTMLFormElement>("app-rate-dialog form")!.dispatchEvent(
            new Event("submit"),
        );
        await fixture.whenStable();

        expect(setSignupRate).toHaveBeenCalledWith(15, "secret");
    });

    it("should offer the automatic sending when the provider is connected", async () => {
        const { el } = await render(
            { open: true, rate: 25, changedAt: null },
            {
                provider: "saaspay",
                auto: false,
                balances: [{ country: "BF", currency: "XOF", available: 12000, frozen: false }],
            },
        );

        expect(el.textContent).toContain("Envoi automatique");
        expect(el.textContent).toContain("12");
    });
});
