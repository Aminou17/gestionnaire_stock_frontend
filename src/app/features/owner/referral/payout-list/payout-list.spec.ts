import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";
import { LOCALE_ID } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";

import { AuthService } from "../../../../core/auth/auth.service";
import { Payout, PayoutSettings } from "../referral.model";
import { ReferralAdminService } from "../referral-admin.service";
import { PayoutList } from "./payout-list";

registerLocaleData(localeFr);

const payout = (extra: Partial<Payout> = {}): Payout => ({
    id: 7,
    amount: 1250,
    method: "orange_money",
    phone: "+226 70 11 22 33",
    status: "REQUESTED",
    reference: null,
    rejectReason: null,
    requestedAt: new Date().toISOString(),
    processedAt: null,
    referrer: { id: 3, code: "ESSAI01", firstName: "Awa", lastName: "Ouédraogo" },
    ...extra,
});

describe("PayoutList", () => {
    beforeEach(() => {
        HTMLDialogElement.prototype.showModal = function () {
            this.setAttribute("open", "");
        };
        HTMLDialogElement.prototype.close = function () {
            this.removeAttribute("open");
        };
    });

    const render = async (payouts: Payout[], settings: PayoutSettings | null) => {
        const sendPayout = vi.fn(() => of(payout({ status: "PAID" })));
        const markPaid = vi.fn(() => of(payout({ status: "PAID" })));

        await TestBed.configureTestingModule({
            imports: [PayoutList],
            providers: [
                provideRouter([]),
                { provide: LOCALE_ID, useValue: "fr" },
                { provide: AuthService, useValue: { user: () => null } },
                { provide: ReferralAdminService, useValue: { sendPayout, markPaid } },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(PayoutList);
        fixture.componentRef.setInput("payouts", payouts);
        fixture.componentRef.setInput("settings", settings);
        fixture.detectChanges();

        const el = fixture.nativeElement as HTMLElement;
        return { fixture, el, sendPayout, markPaid };
    };

    it("should offer to pay by hand when no provider is connected", async () => {
        const { el } = await render([payout()], { provider: null, auto: false, balances: null });

        expect(el.querySelector(".row .btn-primary")!.textContent).toContain("Verser");
        expect(el.textContent).toContain("Versement à la main");
    });

    it("should flag a request older than 3 business days", async () => {
        const old = new Date(Date.now() - 10 * 86_400_000).toISOString();
        const { el } = await render([payout({ requestedAt: old })], null);

        expect(el.querySelector(".badge-warning")!.textContent).toContain("Plus de 3 jours");
    });

    it("should send a payout only after the password", async () => {
        const { fixture, el, sendPayout } = await render([payout()], {
            provider: "saaspay",
            auto: false,
            balances: [],
        });

        const button = el.querySelector<HTMLButtonElement>(".row .btn-primary")!;
        expect(button.textContent).toContain("Envoyer");
        button.click();
        fixture.detectChanges();

        const input = el.querySelector<HTMLInputElement>("input[name=confirmPassword]")!;
        input.value = "secret";
        input.dispatchEvent(new Event("input"));
        el.querySelector<HTMLFormElement>("app-payout-dialog form")!.dispatchEvent(
            new Event("submit"),
        );

        expect(sendPayout).toHaveBeenCalledWith(7, "secret");
    });

    it("should keep paid and refused payouts in the history", async () => {
        const { fixture, el } = await render(
            [
                payout({
                    id: 1,
                    status: "PAID",
                    reference: "PP1",
                    processedAt: "2026-12-01T10:00:00Z",
                }),
            ],
            null,
        );

        expect(el.textContent).toContain("Aucun retrait à verser");
        el.querySelectorAll<HTMLButtonElement>(".chips .chip")[1].click();
        fixture.detectChanges();

        expect(el.textContent).toContain("réf. PP1");
        expect(el.querySelector(".badge-success")!.textContent).toContain("Versé");
    });
});
