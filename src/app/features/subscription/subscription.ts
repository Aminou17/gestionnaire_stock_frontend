import { Component, computed, inject, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";
import { of } from "rxjs";

import { getBackLink } from "../../core/back-link";
import { PRODUCT_NAME } from "../../core/brand";
import { AuthService } from "../../core/auth/auth.service";
import { ModuleStore } from "../../core/modules/module-access";
import {
    DurationKey,
    PlanKey,
    durationOf,
    hasPaymentNumber,
    planOf,
    pricesOf,
} from "../../core/pricing/pricing";
import { ShopSettingsService } from "../../core/shop/shop-settings.service";
import { PageHeader } from "../../layout/page-header/page-header";
import { PaySteps } from "./pay-steps/pay-steps";
import { PayButton } from "./pay-button/pay-button";
import { PlanPicker } from "./plan-picker/plan-picker";
import { CheckoutService } from "../../core/pricing/checkout.service";
import { Icon } from "../../shared/icon/icon";
import { FcfaPipe } from "../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../shared/pipes/shop-date.pipe";

const fcfa = new FcfaPipe();

const addDays = (date: string, days: number) =>
    new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

// Jours entre deux dates AAAA-MM-JJ
const daysBetween = (from: string, to: string) =>
    Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

// Date (AAAA-MM-JJ) + N mois − 1 jour ; le 31 janvier + 1 mois donne fin février, comme PostgreSQL
export const endAfter = (start: string, months: number) => {
    const [y, m, d] = start.split("-").map(Number);
    const target = new Date(Date.UTC(y, m - 1 + months, 1));
    const lastOfMonth = new Date(
        Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
    ).getUTCDate();
    target.setUTCDate(Math.min(d, lastOfMonth));
    target.setUTCDate(target.getUTCDate() - 1);
    return target.toISOString().slice(0, 10);
};

@Component({
    selector: "app-subscription",
    imports: [
        PageHeader,
        Icon,
        RouterLink,
        ShopDatePipe,
        FcfaPipe,
        PaySteps,
        PayButton,
        PlanPicker,
    ],
    templateUrl: "./subscription.html",
    styleUrl: "./subscription.css",
})
export class Subscription {
    // Ouverte depuis les Paramètres ou le bandeau de fin d'essai
    protected back = getBackLink("/settings", "Paramètres");
    protected productName = PRODUCT_NAME;

    private auth = inject(AuthService);
    private shop = inject(ShopSettingsService);

    // Abonnements désactivés par le propriétaire : tout est gratuit, rien à payer
    protected paying = inject(ModuleStore).subscriptions;

    protected pricing = rxResource({ stream: () => this.shop.getPricing() });

    // Formule déjà payée par la boutique (Boutique par défaut)
    protected currentPlan = computed<PlanKey>(() => this.auth.access()?.plan?.chosen ?? "BOUTIQUE");

    // Choix sur la page : la formule de la boutique, au mois
    protected plan = signal<PlanKey>(this.currentPlan());
    protected duration = signal<DurationKey>("month");

    protected offer = computed(() => {
        if (!this.pricing.hasValue()) return null;

        const duration = durationOf(this.duration());
        const plan = planOf(this.plan())!;

        return {
            plan,
            duration,
            price: pricesOf(this.pricing.value().prices, plan.key)[duration.key],
            // « Boutique, 1 an »
            label: `${plan.label}, ${duration.label}`,
        };
    });

    // Paiement en ligne ouvert par le serveur
    protected online = computed(() => this.pricing.hasValue() && !!this.pricing.value().online);

    // Paiements déjà faits par cette boutique
    private checkouts = inject(CheckoutService);
    protected payments = rxResource({
        params: () => this.paying(),
        stream: ({ params: paying }) => (paying ? this.checkouts.payments() : of([])),
    });

    // Les 5 derniers, puis « Voir tout »
    protected historyLimit = 5;
    protected allPayments = signal(false);
    protected shownPayments = computed(() => {
        const list = this.payments.hasValue() ? this.payments.value() : [];
        return this.allPayments() ? list : list.slice(0, this.historyLimit);
    });

    // Changer de formule pendant une période payée : elle commence tout de suite, et les jours restants
    // sont convertis à la valeur de la nouvelle (même calcul que le serveur)
    protected switchDays = computed(() => {
        const status = this.status();
        if (!this.pricing.hasValue() || status?.state !== "paid") return null;
        if (this.plan() === this.currentPlan()) return null;

        const today = new Date().toISOString().slice(0, 10);
        const remaining = daysBetween(today, status.lastDay.slice(0, 10)) + 1;
        if (remaining <= 0) return null;

        const prices = this.pricing.value().prices;
        const before = pricesOf(prices, this.currentPlan()).month;
        const after = pricesOf(prices, this.plan()).month;

        return {
            remaining,
            converted: Math.round((remaining * before) / after),
            from: planOf(this.currentPlan())!.label,
        };
    });

    // Fin de l'accès après ce paiement, comme le calcule le serveur : à la suite de la période en cours
    // (ou d'aujourd'hui) pour la même formule, à partir d'aujourd'hui avec les jours convertis sinon
    protected newEnd = computed(() => {
        const months = durationOf(this.duration()).months;
        const today = new Date().toISOString().slice(0, 10);
        const switching = this.switchDays();
        if (switching) return addDays(endAfter(today, months), switching.converted);

        const status = this.status();
        const nextDay = status
            ? new Date(new Date(status.lastDay).getTime() + 86_400_000).toISOString().slice(0, 10)
            : today;
        return endAfter(nextDay > today ? nextDay : today, months);
    });

    protected hasNumber = computed(
        () => this.pricing.hasValue() && hasPaymentNumber(this.pricing.value().payment),
    );

    // Message prêt à envoyer au support après le paiement
    protected paidMessage = computed(() => {
        const offer = this.offer();
        if (!offer) return null;

        return {
            sujet: "Paiement de l'abonnement",
            message: `J'ai payé ${fcfa.transform(offer.price)} pour la formule ${offer.label}. Référence : `,
        };
    });

    // Sans numéro de paiement : on demande au support comment payer
    protected askMessage = computed(() => {
        const offer = this.offer();
        if (!offer) return null;

        return {
            sujet: "Payer mon abonnement",
            message: `Bonjour, je souhaite payer la formule ${offer.label} (${fcfa.transform(offer.price)}). Comment faire ?`,
        };
    });

    protected planLabel = (key: PlanKey | null) => planOf(key)?.label ?? null;

    // État de l'accès donné par le serveur : essai, payé, délai de grâce ; null sans date de fin
    protected status = computed(() => {
        const access = this.auth.access();
        if (!access?.endsAt) return null;

        // endsAt est le premier instant sans accès : on affiche le dernier jour inclus
        const lastDay = new Date(new Date(access.endsAt).getTime() - 1000).toISOString();
        const days = access.state === "grace" ? 0 : Math.max(access.daysLeft ?? 0, 0);

        return {
            state: access.state,
            lastDay,
            days,
            graceDays: access.state === "grace" ? (access.daysLeft ?? 0) : 0,
            label:
                access.state === "paid"
                    ? "Abonnement actif"
                    : access.state === "grace"
                      ? "Échéance passée"
                      : "Période d'essai",
        };
    });
}
