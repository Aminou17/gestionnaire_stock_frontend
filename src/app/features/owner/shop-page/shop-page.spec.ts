import { HttpErrorResponse } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import { ActivatedRoute, convertToParamMap, provideRouter } from "@angular/router";
import { of, throwError } from "rxjs";

import { ToastService } from "../../../shared/toast/toast.service";
import { OwnedShopDetail, ShopHealth } from "../owned-shop.model";
import { OwnerShopService } from "../owner-shop.service";
import { ReferralAdminService } from "../referral/referral-admin.service";
import { ShopPage } from "./shop-page";

const detail = (overrides: Partial<OwnedShopDetail> = {}): OwnedShopDetail => ({
    id: 5,
    plan: "BOUTIQUE",
    name: "Chez Fatou",
    status: "ACTIVE",
    created_at: "2026-11-01T10:00:00.000Z",
    deleted_at: null,
    trial_ends_at: null,
    paid_until: null,
    access_ends_at: null,
    phone: "0102030405",
    address: "Rue 12, Abidjan",
    country: "Côte d'Ivoire",
    city: "Abidjan",
    last_login_at: "2026-11-13T09:00:00.000Z",
    users: [
        {
            id: 7,
            name: "Fatou",
            email: "fatou@exemple.com",
            role: "admin",
            is_active: true,
            last_login_at: "2026-11-13T09:00:00.000Z",
            created_at: "2026-11-01T10:00:00.000Z",
        },
        {
            id: 8,
            name: "Moussa",
            email: "moussa@exemple.com",
            role: "manager",
            is_active: false,
            last_login_at: null,
            created_at: "2026-11-02T10:00:00.000Z",
        },
    ],
    ...overrides,
});

const HEALTH: ShopHealth = {
    shop_id: 5,
    name: "Chez Fatou",
    health: "green",
    days_used_7: 6,
    days_used_14: 12,
    last_sale_at: null,
    features: [],
    active_days: [],
    startup: { installed: false, products: 0, active_employees: 0, first_sale_at: null },
    device: null,
    pending: { sales: 0, since: null, too_long: false },
};

const httpError = (status: number, message: string) =>
    throwError(() => new HttpErrorResponse({ status, error: { message } }));

describe("ShopPage", () => {
    let service: {
        getShop: ReturnType<typeof vi.fn>;
        sendResetLink: ReturnType<typeof vi.fn>;
        setTemporaryPassword: ReturnType<typeof vi.fn>;
        setTrial: ReturnType<typeof vi.fn>;
        setPaidUntil: ReturnType<typeof vi.fn>;
        setStatus: ReturnType<typeof vi.fn>;
        deleteShop: ReturnType<typeof vi.fn>;
        restoreShop: ReturnType<typeof vi.fn>;
        purgeShop: ReturnType<typeof vi.fn>;
        getShopHealth: ReturnType<typeof vi.fn>;
        getPricing?: ReturnType<typeof vi.fn>;
        setPlan: ReturnType<typeof vi.fn>;
    };

    const render = async (shop: OwnedShopDetail = detail()) => {
        service = {
            getShop: vi.fn(() => of(shop)),
            sendResetLink: vi.fn(() =>
                of({ message: "Un lien a été envoyé à fatou@exemple.com." }),
            ),
            setTemporaryPassword: vi.fn(() =>
                of({
                    user: { id: 7, name: "Fatou", email: "fatou@exemple.com" },
                    password: "Abcdefgh2345",
                }),
            ),
            setTrial: vi.fn(() => of({})),
            setPaidUntil: vi.fn(() => of({})),
            setPlan: vi.fn(() => of({ id: 5, plan: "SOLO" })),
            setStatus: vi.fn(() => of({})),
            deleteShop: vi.fn(() => of({})),
            restoreShop: vi.fn(() => of({})),
            purgeShop: vi.fn(() => of(undefined)),
            // La carte Santé a son propre test
            getShopHealth: vi.fn(() => of(HEALTH)),
        };
        await TestBed.configureTestingModule({
            imports: [ShopPage],
            providers: [
                provideRouter([{ path: "owner/shops", children: [] }]),
                { provide: OwnerShopService, useValue: service },
                // La carte Paiements a ses propres appels : vide ici
                {
                    provide: ReferralAdminService,
                    useValue: {
                        getShopPayments: () => of([]),
                        getShopReferrer: () => of({ shopId: 5, referredAt: null, referrer: null }),
                    },
                },
                {
                    provide: ActivatedRoute,
                    useValue: { snapshot: { paramMap: convertToParamMap({ id: "5" }) } },
                },
            ],
        }).compileComponents();
        const fixture = TestBed.createComponent(ShopPage);
        await fixture.whenStable();
        return fixture;
    };

    // Remplit le mot de passe dans une fenêtre, puis valide
    const typePassword = (dialog: Element, password = "mdp") => {
        const input = dialog.querySelector<HTMLInputElement>("input[name=confirmPassword]")!;
        input.value = password;
        input.dispatchEvent(new Event("input"));
    };

    const confirmSecure = async (fixture: { whenStable(): Promise<unknown> }, el: HTMLElement) => {
        await fixture.whenStable();
        const dialog = el.querySelector("dialog[aria-labelledby=secure-title]")!;
        typePassword(dialog);
        dialog.querySelector<HTMLButtonElement>("button[type=submit]")!.click();
        await fixture.whenStable();
    };

    const button = (el: HTMLElement, text: string) =>
        [...el.querySelectorAll("button")].find((b) =>
            b.textContent?.includes(text),
        ) as HTMLButtonElement;

    beforeAll(() => {
        // Jsdom n'implémente pas les fenêtres <dialog> ; d'autres specs posent une version sans événement close, on impose la nôtre
        HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
            this.open = true;
        };
        HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
            this.open = false;
            this.dispatchEvent(new Event("close"));
        };
    });

    it("should show the summary and the accounts, never an amount", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;

        expect(el.textContent).toContain("Chez Fatou");
        expect(el.textContent).toContain("Rue 12, Abidjan");
        expect(el.textContent).toContain("fatou@exemple.com");
        // Le compte supprimé est replié sous un lien
        expect(el.textContent).not.toContain("moussa@exemple.com");
        expect(el.textContent).toContain("1 compte supprimé");
        expect(el.textContent).toContain("Accès libre");
        expect(el.textContent).not.toContain("Clients");
        expect(el.textContent).not.toMatch(/FCFA|XOF|€|\$|chiffre d'affaires/i);
    });

    it("should hide the empty fields", async () => {
        const fixture = await render(
            detail({ phone: null, address: null, city: null, country: null }),
        );
        const el = fixture.nativeElement as HTMLElement;

        expect(el.querySelectorAll(".facts li").length).toBe(1);
        expect(el.querySelector("[aria-label='Téléphone']")).toBeNull();
    });

    it("should unfold the deleted accounts on demand", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;

        button(el, "1 compte supprimé").click();
        await fixture.whenStable();

        expect(el.querySelector("#deleted-accounts")?.textContent).toContain("moussa@exemple.com");
    });

    it("should show a suspended shop as Suspendue", async () => {
        const fixture = await render(detail({ status: "SUSPENDED" }));

        expect(fixture.nativeElement.querySelector(".hero .badge")?.textContent).toContain(
            "Suspendue",
        );
    });

    it("should show a deleted shop as Supprimée, before its suspension", async () => {
        const fixture = await render(
            detail({ status: "SUSPENDED", deleted_at: "2026-11-20T10:00:00.000Z" }),
        );

        expect(fixture.nativeElement.querySelector(".hero .badge")?.textContent).toContain(
            "Supprimée",
        );
    });

    it("should say the erasing is under way once the 90 days are over", async () => {
        const fixture = await render(
            detail({ status: "SUSPENDED", deleted_at: "2026-01-01T10:00:00.000Z" }),
        );

        expect(fixture.nativeElement.textContent).toContain("Effacement en cours");
    });

    it("should show the trial days left with the primary badge", async () => {
        const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

        const trial = await render(
            detail({ trial_ends_at: inDays(20), access_ends_at: inDays(20) }),
        );
        const trialBadge = trial.nativeElement.querySelector(".hero .badge") as HTMLElement;
        expect(trialBadge.textContent).toContain("En essai · 20 jours");
        expect(trialBadge.classList.contains("badge-primary")).toBe(true);
    });

    it("should show an ended trial with the warning badge, to follow up", async () => {
        const past = new Date(Date.now() - 30 * 86_400_000).toISOString();
        const fixture = await render(detail({ trial_ends_at: past, access_ends_at: past }));
        const badge = fixture.nativeElement.querySelector(".hero .badge") as HTMLElement;

        expect(badge.textContent).toContain("Essai terminé");
        expect(badge.classList.contains("badge-warning")).toBe(true);
    });

    it("should offer the password actions only for active accounts, in a menu", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;

        expect(el.querySelectorAll(".account-menu").length).toBe(1);
        expect(el.querySelector(".account .initials")?.textContent?.trim()).toBe("F");
    });

    it("should call sendResetLink with the account id and confirm with a toast", async () => {
        const fixture = await render();
        const toast = TestBed.inject(ToastService);

        fixture.componentInstance.onAccountMenu("link", detail().users[0]);
        await fixture.whenStable();

        expect(service.sendResetLink).toHaveBeenCalledWith(5, 7);
        expect(toast.message()).toBe("Un lien a été envoyé à fatou@exemple.com.");
    });

    it("should show the error when the link cannot be sent", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;
        service.sendResetLink.mockReturnValue(
            httpError(503, "L'envoi d'e-mails n'est pas configuré."),
        );

        fixture.componentInstance.onAccountMenu("link", detail().users[0]);
        await fixture.whenStable();

        expect(el.querySelector(".alert-error")?.textContent).toContain(
            "L'envoi d'e-mails n'est pas configuré.",
        );
    });

    it("should ask for confirmation before creating a temporary password", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;

        fixture.componentInstance.onAccountMenu("temp", detail().users[0]);
        await fixture.whenStable();

        expect(service.setTemporaryPassword).not.toHaveBeenCalled();
        expect(el.querySelector("#temp-title")?.textContent).toContain(
            "Donner un mot de passe provisoire ?",
        );
        expect(el.textContent).not.toContain("Abcdefgh2345");
    });

    it("should show the temporary password once, then clear it when the dialog closes", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;

        fixture.componentInstance.onAccountMenu("temp", detail().users[0]);
        await fixture.whenStable();
        typePassword(el.querySelector("dialog[aria-labelledby=temp-title]")!);
        button(el, "Créer le mot de passe").click();
        await fixture.whenStable();

        expect(service.setTemporaryPassword).toHaveBeenCalledWith(5, 7, "mdp");
        expect(el.querySelector(".credentials")?.textContent).toContain("Abcdefgh2345");

        button(el, "Fermer").click();
        await fixture.whenStable();

        expect(fixture.componentInstance.tempPassword()).toBeNull();
        expect(el.textContent).not.toContain("Abcdefgh2345");
    });

    it("should show the error of the temporary password in the dialog", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;
        service.setTemporaryPassword.mockReturnValue(
            httpError(404, "Compte introuvable dans cette boutique."),
        );

        fixture.componentInstance.onAccountMenu("temp", detail().users[0]);
        await fixture.whenStable();
        typePassword(el.querySelector("dialog[aria-labelledby=temp-title]")!);
        button(el, "Créer le mot de passe").click();
        await fixture.whenStable();

        expect(el.querySelector("dialog .alert-error")?.textContent).toContain(
            "Compte introuvable dans cette boutique.",
        );
        expect(fixture.componentInstance.tempPassword()).toBeNull();
    });

    it("should not create a temporary password without the owner password", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;

        fixture.componentInstance.onAccountMenu("temp", detail().users[0]);
        await fixture.whenStable();
        button(el, "Créer le mot de passe").click();
        await fixture.whenStable();

        expect(service.setTemporaryPassword).not.toHaveBeenCalled();
        expect(fixture.componentInstance.tempError()).toBe("Entrez votre mot de passe.");
    });

    it("should send only the trial days when the date did not change", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;
        const page = fixture.componentInstance;

        for (const days of [1, 365]) {
            page.toggleMore();
            page.trialDays.set(days);
            const saving = page.saveMore();
            await confirmSecure(fixture, el);
            await saving;

            expect(service.setTrial).toHaveBeenLastCalledWith(5, days, "mdp");
        }
        expect(service.setPaidUntil).not.toHaveBeenCalled();
        expect(TestBed.inject(ToastService).message()).toBe("Abonnement enregistré");
    });

    it("should save the free date and the trial days with one button", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;

        button(el, "Autre date ou jours d'essai").click();
        await fixture.whenStable();
        fixture.componentInstance.paidUntil.set("2027-01-15");
        fixture.componentInstance.trialDays.set(14);
        el.querySelector<HTMLButtonElement>(".more button[type=submit]")!.click();
        await fixture.whenStable();

        // Le résumé est montré avant le mot de passe
        expect(el.querySelector("dialog[aria-labelledby=secure-title]")?.textContent).toContain(
            "14 jours d'essai",
        );
        expect(service.setPaidUntil).not.toHaveBeenCalled();

        await confirmSecure(fixture, el);

        expect(service.setPaidUntil).toHaveBeenCalledWith(5, "2027-01-15", "mdp");
        expect(service.setTrial).toHaveBeenCalledWith(5, 14, "mdp");
    });

    it("should refuse a trial outside 1 to 365 days without calling the API", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;
        const page = fixture.componentInstance;

        page.toggleMore();
        for (const days of [0, -5, 366, 2.5]) {
            page.trialDays.set(days);
            await page.saveMore();
            await fixture.whenStable();
        }

        expect(service.setTrial).not.toHaveBeenCalled();
        expect(el.querySelector(".more .alert-error")?.textContent).toContain("entre 1 et 365");
    });

    it("should ask for a change before saving the free form", async () => {
        const fixture = await render();
        const page = fixture.componentInstance;

        page.toggleMore();
        await page.saveMore();

        expect(service.setPaidUntil).not.toHaveBeenCalled();
        expect(page.formError()).toContain("Choisissez une date");
    });

    it("should ask for confirmation before suspending the shop", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;

        fixture.componentInstance.onMenu("suspend");
        await fixture.whenStable();

        expect(service.setStatus).not.toHaveBeenCalled();
        expect(
            el.querySelector<HTMLDialogElement>("dialog[aria-labelledby='suspend-title']")?.open,
        ).toBe(true);

        el.querySelector<HTMLButtonElement>(
            "dialog[aria-labelledby='suspend-title'] button[type='submit']",
        )!.click();
        await fixture.whenStable();

        expect(service.setStatus).toHaveBeenCalledWith(5, "SUSPENDED");
    });

    it("should ask for confirmation before deleting the shop", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;

        fixture.componentInstance.onMenu("delete");
        await fixture.whenStable();
        expect(service.deleteShop).not.toHaveBeenCalled();

        el.querySelector<HTMLButtonElement>(
            "dialog[aria-labelledby='delete-title'] button[type='submit']",
        )!.click();
        await fixture.whenStable();

        expect(service.deleteShop).toHaveBeenCalledWith(5);
    });

    it("should erase the shop only after three confirmations, each with its own button", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;
        const submit = () =>
            el.querySelector<HTMLButtonElement>(
                "dialog[aria-labelledby='purge-title'] button[type='submit']",
            )!;

        fixture.componentInstance.onMenu("purge");
        await fixture.whenStable();

        const labels: string[] = [];
        for (let step = 0; step < 3; step++) {
            expect(service.purgeShop).not.toHaveBeenCalled();
            labels.push(submit().textContent!.trim());
            if (step === 2) typePassword(el.querySelector("dialog[aria-labelledby=purge-title]")!);
            submit().click();
            await fixture.whenStable();
        }

        expect(new Set(labels).size).toBe(3);
        expect(service.purgeShop).toHaveBeenCalledWith(5, "mdp");
    });

    it("should keep the purge dialog open with the message of the API", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;
        const page = fixture.componentInstance;
        service.purgeShop.mockReturnValue(
            httpError(409, "Cette boutique a déjà payé un abonnement."),
        );

        page.askPurge();
        page.purgeStep.set(3);
        page.purgePassword.set("mdp");
        page.confirmPurge();
        await fixture.whenStable();

        const dialog = el.querySelector<HTMLDialogElement>("dialog[aria-labelledby=purge-title]")!;
        expect(dialog.open).toBe(true);
        expect(dialog.querySelector("[role=alert]")?.textContent).toContain("déjà payé");
    });

    it("should offer to restore a deleted shop and hide the subscription block", async () => {
        const fixture = await render(
            detail({ status: "SUSPENDED", deleted_at: new Date().toISOString() }),
        );
        const el = fixture.nativeElement as HTMLElement;

        expect(el.querySelector(".subscription")).toBeNull();
        expect(el.querySelectorAll(".account-menu").length).toBe(0);

        button(el, "Restaurer").click();
        expect(service.restoreShop).toHaveBeenCalledWith(5);
    });

    it("should open the payment window with one month chosen, without changing the date yet", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;
        service.getPricing = vi.fn(() =>
            of({
                prices: {
                    solo: { month: 3000, year: 30000 },
                    boutique: { month: 5000, year: 50000 },
                },
            }),
        );

        el.querySelector<HTMLButtonElement>(".extend-btn")!.click();
        await fixture.whenStable();
        fixture.detectChanges();

        // La formule de la boutique est choisie d'avance, avec son prix d'un mois
        const pressed = el.querySelector('.plans [aria-pressed="true"]');
        expect(pressed?.textContent).toContain("Boutique");
        expect(el.querySelector<HTMLInputElement>('input[name="amount"]')!.value).toContain("5");

        const expected = new Date();
        expected.setMonth(expected.getMonth() + 1);
        const until = el.querySelector<HTMLInputElement>("#pay-title")?.closest("dialog");
        expect(until?.open).toBe(true);
        expect(el.querySelector<HTMLInputElement>('input[name="until"]')!.value.slice(0, 7)).toBe(
            expected.toISOString().slice(0, 7),
        );
        expect(service.setPaidUntil).not.toHaveBeenCalled();
    });

    it("should change the plan after asking the password", async () => {
        const fixture = await render();
        fixture.detectChanges();
        const el = fixture.nativeElement as HTMLElement;

        const solo = [...el.querySelectorAll<HTMLButtonElement>(".plan-switch button")].find((b) =>
            b.textContent?.includes("Solo"),
        )!;
        solo.click();
        fixture.detectChanges();
        expect(el.querySelector("dialog[aria-labelledby=secure-title]")?.textContent).toContain(
            "Passer en formule Solo",
        );
        await confirmSecure(fixture, el);

        expect(service.setPlan).toHaveBeenCalledWith(5, "SOLO", "mdp");
    });

    it("should extend from the paid date when it is still to come", async () => {
        const fixture = await render(
            detail({ paid_until: "2099-01-31", access_ends_at: "2099-02-01T00:00:00.000Z" }),
        );
        const el = fixture.nativeElement as HTMLElement;

        expect(el.querySelector(".sub-text strong")?.textContent).toContain(
            "Accès jusqu'au 31 janv. 2099",
        );
        expect(el.querySelector(".sub-text small")?.textContent).toMatch(
            /^Payée, encore \d+ jours$/,
        );
        expect(fixture.componentInstance.extensions().map((o) => o.date)).toEqual([
            "2099-02-28",
            "2100-01-31",
        ]);
    });
});
