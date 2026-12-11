import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";
import { Component, LOCALE_ID, input } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";

import { Access, AuthService } from "../../core/auth/auth.service";
import { ModuleStore } from "../../core/modules/module-access";
import { CheckoutService, ShopPayment } from "../../core/pricing/checkout.service";
import { PaymentInfo, Pricing } from "../../core/pricing/pricing";
import { ShopSettingsService } from "../../core/shop/shop-settings.service";
import { PageHeader } from "../../layout/page-header/page-header";
import { Subscription, endAfter } from "./subscription";

registerLocaleData(localeFr);

@Component({ selector: "app-page-header", template: "" })
class HeaderStub {
    title = input<string>();
    subtitle = input<string>();
    section = input<string>();
    back = input<unknown>();
    backLabel = input<string>();
}

// Les montants utilisent une espace insécable : on la remplace pour comparer
const norm = (text?: string | null) => (text ?? "").replace(/\u00a0/g, " ");

const noNumber: PaymentInfo = { orangeMoney: null, moov: null, payee: null, note: null };

const pricing = (payment: Partial<PaymentInfo> = {}): Pricing => ({
    prices: { solo: { month: 3000, year: 30000 }, boutique: { month: 5000, year: 50000 } },
    payment: { ...noNumber, ...payment },
});

describe("Subscription", () => {
    let fixture: ComponentFixture<Subscription>;
    let start: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        start = vi.fn(() => of({ reference: "CS-ABCDEFGHJK", checkoutUrl: "about:blank" }));
    });

    async function render(
        options: {
            access?: Access | null;
            paying?: boolean;
            pricing?: Pricing;
            payments?: ShopPayment[];
        } = {},
    ) {
        const store = new ModuleStore();
        store.subscriptions.set(options.paying ?? true);

        await TestBed.configureTestingModule({
            imports: [Subscription],
            providers: [
                provideRouter([]),
                { provide: LOCALE_ID, useValue: "fr" },
                { provide: ModuleStore, useValue: store },
                {
                    provide: AuthService,
                    useValue: {
                        user: () => null,
                        isAdmin: () => true,
                        roleLabel: () => "Admin",
                        access: () => options.access ?? null,
                    },
                },
                {
                    provide: CheckoutService,
                    useValue: { payments: () => of(options.payments ?? []), start },
                },
                {
                    provide: ShopSettingsService,
                    useValue: {
                        getPricing: () => of(options.pricing ?? pricing()),
                        info: () => ({ phone: "+226 66 09 90 60" }),
                        defaultCountryCode: () => "226",
                    },
                },
            ],
        })
            // L'en-tête (cloche, menu) a ses propres tests
            .overrideComponent(Subscription, {
                remove: { imports: [PageHeader] },
                add: { imports: [HeaderStub] },
            })
            .compileComponents();

        fixture = TestBed.createComponent(Subscription);
        await fixture.whenStable();
        fixture.detectChanges();
        return fixture.nativeElement as HTMLElement;
    }

    const trial = (days: number): Access => ({
        state: "trial",
        endsAt: new Date(Date.now() + days * 86_400_000).toISOString(),
        daysLeft: Math.ceil(days),
        blocked: false,
    });

    const cards = (el: HTMLElement) => [...el.querySelectorAll<HTMLButtonElement>(".card-plan")];
    const switchButton = (el: HTMLElement, text: string) =>
        [...el.querySelectorAll<HTMLButtonElement>(".switch button")].find((b) =>
            b.textContent?.includes(text),
        )!;

    it("montre les deux formules, Boutique choisie et au mois par défaut", async () => {
        const el = await render();

        expect(norm(el.querySelector("#plan-title")?.textContent)).toContain("Choisir une formule");
        expect(cards(el).map((c) => c.getAttribute("aria-checked"))).toEqual(["false", "true"]);
        expect(norm(cards(el)[0].textContent)).toContain("Solo");
        expect(norm(cards(el)[0].textContent)).toContain("3 000 F");
        expect(norm(cards(el)[1].textContent)).toContain("5 000 F");
        expect(norm(cards(el)[1].textContent)).toContain("Employés");
        expect(norm(el.textContent)).not.toContain("3 mois");
    });

    it("passe à l'année avec les mois offerts, et à Solo", async () => {
        const el = await render();

        expect(norm(switchButton(el, "Annuel").textContent)).toContain("2 mois offerts");
        switchButton(el, "Annuel").click();
        fixture.detectChanges();
        expect(norm(cards(el)[1].textContent)).toContain("50 000 F");
        expect(norm(cards(el)[1].textContent)).toContain("4 167 F par mois");

        cards(el)[0].click();
        fixture.detectChanges();
        const link = el.querySelector("a.paid")!.getAttribute("href")!;
        expect(norm(decodeURIComponent(link.replace(/\+/g, " ")))).toContain(
            "formule Solo, 1 an (30 000 F)",
        );
    });

    it("explique comment payer avec les numéros, le motif et le message prérempli", async () => {
        const el = await render({
            pricing: pricing({ orangeMoney: "+226 70 12 34 56", payee: "Awa Ouédraogo" }),
        });
        const pay = el.querySelector(".pay")!;

        expect(pay.querySelectorAll(".steps > li").length).toBe(3);
        expect(norm(pay.textContent)).toContain("Envoyez 5 000 F");
        expect(norm(pay.textContent)).toContain("70 12 34 56");
        expect(norm(pay.textContent)).toContain("Au nom de Awa Ouédraogo");
        expect(norm(pay.textContent)).toContain("66 09 90 60");
        expect(pay.querySelector(".method-dot.moov")).toBeNull();

        const link = pay.querySelector<HTMLAnchorElement>("a.paid")!;
        const url = decodeURIComponent(link.getAttribute("href")!.replace(/\+/g, " "));
        expect(url).toContain("/support/new");
        expect(norm(url)).toContain(
            "J'ai payé 5 000 F pour la formule Boutique, 1 mois. Référence :",
        );
    });

    it("renvoie vers le support quand aucun numéro n'est réglé", async () => {
        const el = await render();
        const pay = el.querySelector(".pay")!;

        expect(pay.querySelector(".steps")).toBeNull();
        expect(norm(pay.textContent)).toContain("Écrivez au support pour payer");
        expect(pay.querySelector("a.paid")?.getAttribute("href")).toContain("/support/new");
    });

    it("dit qu'il n'y a rien à régler quand les abonnements sont désactivés", async () => {
        const el = await render({ paying: false });

        expect(norm(el.textContent)).toContain("Aucun abonnement à régler");
        expect(el.querySelector(".plan")).toBeNull();
        expect(el.querySelector(".pay")).toBeNull();
        expect(el.querySelector("app-plan-picker")).toBeNull();
    });

    it("affiche les jours restants donnés par le serveur", async () => {
        const el = await render({ access: trial(9.5) });
        expect(el.querySelector(".trial .days")?.textContent?.trim()).toBe("10");
        expect(norm(el.querySelector(".trial")?.textContent)).toContain("jours restants");
        expect(norm(el.textContent)).toContain("Période d'essai");
    });

    it("affiche un abonnement payé", async () => {
        const el = await render({ access: { ...trial(40), state: "paid" } });
        expect(norm(el.querySelector(".badge-success")?.textContent)).toContain("Abonnement actif");
        expect(norm(el.querySelector("#plan-title")?.textContent)).toContain("Prolonger");
        expect(norm(el.querySelector(".hero")?.textContent)).toContain("Formule Boutique");
        expect(norm(cards(el)[1].textContent)).toContain("Votre formule");
    });

    it("signale les jours de grâce après l'échéance", async () => {
        const el = await render({
            access: {
                state: "grace",
                endsAt: new Date(Date.now() - 86_400_000).toISOString(),
                daysLeft: 2,
                blocked: false,
            },
        });
        expect(norm(el.querySelector(".trial.ended")?.textContent)).toContain("coupé dans 2");
        expect(norm(el.querySelector(".badge-danger")?.textContent)).toContain("Échéance passée");
    });

    it("n'affiche aucun compte à rebours sans date de fin", async () => {
        const el = await render();
        expect(el.querySelector(".trial")).toBeNull();
        expect(norm(el.textContent)).toContain("Sans limite");
    });

    it("paiement en ligne ouvert : un bouton Payer au prix choisi, envoyé avec la formule", async () => {
        const el = await render({ pricing: { ...pricing(), online: true } });

        expect(norm(el.querySelector("app-pay-button button")?.textContent)).toContain(
            "Payer · 5 000 F",
        );
        expect(norm(el.querySelector(".until")?.textContent)).toContain("Votre accès ira jusqu'au");
        expect(el.querySelector('a[href^="/support"]')).toBeNull();

        cards(el)[0].click();
        switchButton(el, "Annuel").click();
        fixture.detectChanges();
        expect(norm(el.querySelector("app-pay-button button")?.textContent)).toContain(
            "Payer · 30 000 F",
        );

        el.querySelector<HTMLButtonElement>("app-pay-button button")!.click();
        expect(start).toHaveBeenCalledWith("SOLO", "year");
    });

    it("propose de prolonger la même formule, à partir du lendemain de la fin", async () => {
        const el = await render({
            access: {
                state: "paid",
                endsAt: "2027-05-07T00:00:00Z",
                daysLeft: 151,
                blocked: false,
            },
            pricing: { ...pricing(), online: true },
        });

        expect(norm(el.querySelector("app-pay-button button")?.textContent)).toContain(
            "Prolonger · 5 000 F",
        );
        expect(norm(el.querySelector(".until")?.textContent)).toContain("6 juin 2027");
        expect(el.querySelector(".switch-note")).toBeNull();
    });

    it("changer de formule convertit les jours restants à la valeur de la nouvelle", async () => {
        const el = await render({
            access: {
                state: "paid",
                // Premier instant sans accès dans 19 jours, à minuit : 19 jours restants avec aujourd'hui
                endsAt: `${new Date(Date.now() + 19 * 86_400_000).toISOString().slice(0, 10)}T00:00:00Z`,
                daysLeft: 19,
                blocked: false,
                plan: { chosen: "BOUTIQUE", current: "BOUTIQUE", allowed: true },
            },
            pricing: { ...pricing(), online: true },
        });

        cards(el)[0].click();
        fixture.detectChanges();
        const note = norm(el.querySelector(".switch-note")?.textContent);
        expect(note).toContain("La formule Solo commence aujourd'hui");
        // 19 jours de Boutique à 5 000 F valent 32 jours de Solo à 3 000 F
        expect(note).toMatch(/Vos 19 jours restants en Boutique deviennent 32 jours en Solo/);
    });

    it("calcule la fin comme le serveur, fins de mois comprises", () => {
        expect(endAfter("2027-05-07", 3)).toBe("2027-08-06");
        expect(endAfter("2027-01-31", 1)).toBe("2027-02-27");
        expect(endAfter("2026-12-07", 12)).toBe("2027-12-06");
    });

    it("montre les 5 derniers paiements, puis tout sur demande", async () => {
        const payments = Array.from({ length: 7 }, (_, i) => ({
            id: i + 1,
            amount: 5000,
            plan: null,
            paidUntil: "2027-01-06",
            online: i % 2 === 0,
            createdAt: "2026-12-07T10:00:00Z",
            refunded: false,
        }));
        const el = await render({ payments });

        expect(el.querySelectorAll(".history-list li").length).toBe(5);
        expect(norm(el.querySelector(".history-list li")?.textContent)).toContain("en ligne");
        el.querySelector<HTMLButtonElement>(".history .more")!.click();
        fixture.detectChanges();
        expect(el.querySelectorAll(".history-list li").length).toBe(7);
    });

    it("liste les paiements déjà faits, le remboursé barré", async () => {
        const el = await render({
            payments: [
                {
                    id: 2,
                    amount: 13500,
                    plan: "SOLO",
                    paidUntil: "2027-03-06",
                    online: true,
                    createdAt: "2026-12-07T10:00:00Z",
                    refunded: false,
                },
                {
                    id: 1,
                    amount: 5000,
                    plan: null,
                    paidUntil: "2026-12-06",
                    online: false,
                    createdAt: "2026-11-06T10:00:00Z",
                    refunded: true,
                },
            ],
        });

        const rows = el.querySelectorAll(".history-list li");
        expect(rows.length).toBe(2);
        expect(norm(rows[0].textContent)).toContain("13 500 F");
        expect(norm(rows[0].textContent)).toContain("6 mars 2027");
        expect(norm(rows[0].textContent)).toContain("Solo ·");
        expect(rows[1].classList.contains("refunded")).toBe(true);
        expect(norm(rows[1].textContent)).toContain("Remboursé");
    });
});
