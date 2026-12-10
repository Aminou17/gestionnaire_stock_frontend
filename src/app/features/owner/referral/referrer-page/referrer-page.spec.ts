import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";
import { LOCALE_ID } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { ActivatedRoute, convertToParamMap, provideRouter } from "@angular/router";
import { of } from "rxjs";

import { AuthService } from "../../../../core/auth/auth.service";
import { ReferralAdminService } from "../referral-admin.service";
import { ReferrerDetail } from "../referral.model";
import { ReferrerPage } from "./referrer-page";

registerLocaleData(localeFr);

const detail = (): ReferrerDetail => ({
    referrer: {
        id: 6,
        code: "ESSAI01",
        firstName: "Awa",
        lastName: "Ouédraogo",
        email: "awa@example.invalid",
        phone: "+226 70 11 22 33",
        payoutMethod: "orange_money",
        payoutPhone: "+226 70 11 22 33",
        payoutPhoneChangedAt: null,
        commissionRate: 25,
        status: "ACTIVE",
        rulesAcceptedAt: "2026-11-01T10:00:00Z",
        rulesVersion: "2026-11-30",
        lastLoginAt: null,
        createdAt: "2026-10-26T10:00:00Z",
        hasPassword: true,
    },
    link: "https://exemple.invalid/?ref=ESSAI01",
    account: { failedLogins: 0, lockedUntil: null, passwordChangedAt: null },
    stats: {
        shops: 1,
        shopsPaid: 1,
        shopsTrial: 0,
        shopsLate: 0,
        shopsStopped: 0,
        payments: 2,
        paid: 10000,
    },
    balance: { pending: 1250, available: 0, requested: 1250, paid: 0 },
    shops: [],
    earnings: [],
    payouts: [
        {
            id: 9,
            amount: 1250,
            method: "orange_money",
            phone: "+226 70 11 22 33",
            status: "REQUESTED",
            reference: null,
            rejectReason: null,
            requestedAt: new Date().toISOString(),
            processedAt: null,
        },
    ],
    history: [
        {
            id: 1,
            action: "REFERRER_RATE_CHANGED",
            details: { from: 20, rate: 25 },
            createdAt: "2026-12-01T10:00:00Z",
        },
    ],
});

describe("ReferrerPage", () => {
    const render = async (tab: string | null = null) => {
        await TestBed.configureTestingModule({
            imports: [ReferrerPage],
            providers: [
                provideRouter([]),
                { provide: LOCALE_ID, useValue: "fr" },
                {
                    provide: AuthService,
                    useValue: { user: () => null, isOwner: () => true, isAdmin: () => false },
                },
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            paramMap: convertToParamMap({ id: "6" }),
                            queryParamMap: convertToParamMap(tab ? { onglet: tab } : {}),
                        },
                    },
                },
                {
                    provide: ReferralAdminService,
                    useValue: {
                        getReferrer: () => of(detail()),
                        getPayoutSettings: () =>
                            of({ provider: null, auto: false, balances: null }),
                    },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(ReferrerPage);
        await fixture.whenStable();
        fixture.detectChanges();
        return { fixture, el: fixture.nativeElement as HTMLElement };
    };

    const text = (el: HTMLElement) => el.textContent!.replace(/\s+/g, " ");

    it("should put the open payout first, with the manual payment when nothing is connected", async () => {
        const { el } = await render();

        const banner = el.querySelector(".payout-now")!;
        expect(text(banner as HTMLElement)).toContain("Retrait demandé · 1 250 F");
        expect(banner.querySelector(".btn-primary")!.textContent).toContain("Verser");
    });

    it("should show what the owner keeps on the payments of the referred shops", async () => {
        const { el } = await render();

        // 10 000 F payés, 2 500 F gagnés par le partenaire
        expect(text(el)).toContain("Net pour vous : 7 500 F");
    });

    it("should split the earnings in a bar on the Gains tab", async () => {
        const { el } = await render("gains");

        expect(el.querySelectorAll(".split-bar span").length).toBe(2);
        expect(text(el)).toContain("En attente");
    });

    it("should tell the rate change with the old and new rate in the journal", async () => {
        const { el } = await render("compte");

        expect(text(el)).toContain("Taux passé de 20 % à 25 %");
    });
});
