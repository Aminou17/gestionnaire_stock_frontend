import { TestBed } from "@angular/core/testing";
import { of } from "rxjs";

import { ReferrerSignupStatus } from "../../../referrer/referrer-signup-status.service";
import { ReferrerSignupSettings } from "../referral.model";
import { ReferralAdminService } from "../referral-admin.service";
import { SignupSetting } from "./signup-setting";

describe("SignupSetting", () => {
    beforeEach(() => {
        HTMLDialogElement.prototype.showModal = function () {
            this.setAttribute("open", "");
        };
        // Le navigateur envoie l'événement close plus tard, pas pendant l'appel
        HTMLDialogElement.prototype.close = function () {
            this.removeAttribute("open");
            setTimeout(() => this.dispatchEvent(new Event("close")));
        };
    });

    const render = async (settings: ReferrerSignupSettings) => {
        const setSignupOpen = vi.fn((open: boolean) => of({ ...settings, open }));
        const setSignupRate = vi.fn((rate: number) => of({ ...settings, rate }));
        const reload = vi.fn();
        await TestBed.configureTestingModule({
            imports: [SignupSetting],
            providers: [
                {
                    provide: ReferralAdminService,
                    useValue: {
                        getSignupSettings: () => of(settings),
                        setSignupOpen,
                        setSignupRate,
                    },
                },
                { provide: ReferrerSignupStatus, useValue: { reload } },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(SignupSetting);
        await fixture.whenStable();
        fixture.detectChanges();
        return {
            fixture,
            el: fixture.nativeElement as HTMLElement,
            setSignupOpen,
            setSignupRate,
            reload,
        };
    };

    it("should say the signup is closed and offer to open it", async () => {
        const { el } = await render({ open: false, rate: 25, changedAt: null });

        expect(el.textContent).toContain("Fermée");
        expect(el.querySelector(".panel-head .btn")!.textContent).toContain("Ouvrir");
    });

    it("should open the signup only after confirmation", async () => {
        const { fixture, el, setSignupOpen, reload } = await render({
            open: false,
            rate: 25,
            changedAt: null,
        });

        el.querySelector<HTMLButtonElement>(".panel-head .btn")!.click();
        fixture.detectChanges();
        expect(setSignupOpen).not.toHaveBeenCalled();

        el.querySelector<HTMLButtonElement>("dialog .btn-danger")!.click();
        await new Promise((resolve) => setTimeout(resolve));
        await fixture.whenStable();
        fixture.detectChanges();

        expect(setSignupOpen).toHaveBeenCalledWith(true);
        expect(reload).toHaveBeenCalled();
        expect(el.textContent).toContain("Ouverte à tous");
    });

    it("should save the rate for new partners", async () => {
        const { fixture, el, setSignupRate, reload } = await render({
            open: true,
            rate: 25,
            changedAt: null,
        });

        expect(el.querySelector(".rate-row .btn")).toBeNull();
        const input = el.querySelector<HTMLInputElement>("#signup-rate")!;
        input.value = "15";
        input.dispatchEvent(new Event("input"));
        fixture.detectChanges();

        el.querySelector<HTMLButtonElement>(".rate-row .btn")!.click();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(setSignupRate).toHaveBeenCalledWith(15);
        expect(reload).toHaveBeenCalled();
        expect(el.textContent).toContain("Enregistré");
    });
});
