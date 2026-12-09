import { TestBed } from "@angular/core/testing";
import { of } from "rxjs";

import { PayoutSettings } from "../referral.model";
import { ReferralAdminService } from "../referral-admin.service";
import { PayoutSending } from "./payout-sending";

describe("PayoutSending", () => {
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

    const render = async (settings: PayoutSettings) => {
        const setPayoutAuto = vi.fn((auto: boolean) => of({ ...settings, auto }));
        await TestBed.configureTestingModule({
            imports: [PayoutSending],
            providers: [
                {
                    provide: ReferralAdminService,
                    useValue: { getPayoutSettings: () => of(settings), setPayoutAuto },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(PayoutSending);
        await fixture.whenStable();
        fixture.detectChanges();
        return { fixture, el: fixture.nativeElement as HTMLElement, setPayoutAuto };
    };

    it("should explain the manual payout when no payment provider is connected", async () => {
        const { el } = await render({ provider: null, auto: false, balances: null });

        expect(el.textContent).toContain("À la main");
        expect(el.querySelector(".panel-head .btn")).toBeNull();
    });

    it("should show the provider balance and offer to make sending automatic", async () => {
        const { el } = await render({
            provider: "saspay",
            auto: false,
            balances: [{ country: "BF", currency: "XOF", available: 125000, frozen: false }],
        });

        expect(el.textContent).toContain("D'un clic sur chaque demande");
        expect(el.querySelector(".balances")!.textContent).toContain("125");
        expect(el.querySelector(".panel-head .btn")!.textContent).toContain("Rendre automatique");
    });

    it("should turn automatic sending on only after confirmation", async () => {
        const { fixture, el, setPayoutAuto } = await render({
            provider: "saspay",
            auto: false,
            balances: [],
        });

        el.querySelector<HTMLButtonElement>(".panel-head .btn")!.click();
        fixture.detectChanges();
        expect(setPayoutAuto).not.toHaveBeenCalled();

        el.querySelector<HTMLButtonElement>("dialog .btn-danger")!.click();
        // la réponse de la fenêtre arrive par une promesse : on la laisse se résoudre
        await new Promise((resolve) => setTimeout(resolve));
        await fixture.whenStable();
        fixture.detectChanges();

        expect(setPayoutAuto).toHaveBeenCalledWith(true);
        expect(el.textContent).toContain("Automatique");
    });
});
