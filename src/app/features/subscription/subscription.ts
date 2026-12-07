import { Component, computed, inject, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";
import { of } from "rxjs";

import { getBackLink } from "../../core/back-link";
import { PRODUCT_NAME } from "../../core/brand";
import { AuthService } from "../../core/auth/auth.service";
import { ModuleStore } from "../../core/modules/module-access";
import {
    DURATIONS,
    DurationKey,
    hasPaymentNumber,
    savingBadge,
    savingOf,
} from "../../core/pricing/pricing";
import { ShopSettingsService } from "../../core/shop/shop-settings.service";
import { PageHeader } from "../../layout/page-header/page-header";
import { PaySteps } from "./pay-steps/pay-steps";
import { PayButton } from "./pay-button/pay-button";
import { CheckoutService } from "../../core/pricing/checkout.service";
import { Icon } from "../../shared/icon/icon";
import { IconName } from "../../shared/icon/icons";
import { FcfaPipe } from "../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../shared/pipes/shop-date.pipe";

interface Included {
    label: string;
    icon: IconName;
}

// Tout ce que comprend la formule unique
const INCLUDED: Included[] = [
    { label: "Ventes et tickets", icon: "cart" },
    { label: "Caisse et dépenses", icon: "wallet" },
    { label: "Stock et alertes", icon: "package" },
    { label: "Inventaires", icon: "clipboard" },
    { label: "Clients et dettes", icon: "users" },
    { label: "Employés et rôles", icon: "key" },
    { label: "Ventes sans internet", icon: "wifi" },
    { label: "Application Android", icon: "smartphone" },
];

const fcfa = new FcfaPipe();

// Date (AAAA-MM-JJ) + N mois − 1 jour ; le 31 janvier + 1 mois donne fin février, comme PostgreSQL
export const endAfter = (start: string, months: number) => {
    const [y, m, d] = start.split("-").map(Number);
    const target = new Date(Date.UTC(y, m - 1 + months, 1));
    const lastOfMonth = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    target.setUTCDate(Math.min(d, lastOfMonth));
    target.setUTCDate(target.getUTCDate() - 1);
    return target.toISOString().slice(0, 10);
};

@Component({
    selector: "app-subscription",
    imports: [PageHeader, Icon, RouterLink, ShopDatePipe, FcfaPipe, PaySteps, PayButton],
    templateUrl: "./subscription.html",
    styleUrl: "./subscription.css",
})
export class Subscription {
    // Ouverte depuis les Paramètres ou le bandeau de fin d'essai
    protected back = getBackLink("/settings", "Paramètres");
    protected productName = PRODUCT_NAME;
    protected included = INCLUDED;
    protected durations = DURATIONS;

    private auth = inject(AuthService);
    private shop = inject(ShopSettingsService);

    // Abonnements désactivés par le propriétaire : tout est gratuit, rien à payer
    protected paying = inject(ModuleStore).subscriptions;

    protected pricing = rxResource({ stream: () => this.shop.getPricing() });

    // Durée choisie dans les segments ; 3 mois par défaut, le bon compromis
    protected chosen = signal<DurationKey>("quarter");

    protected offer = computed(() => {
        if (!this.pricing.hasValue()) return null;

        const prices = this.pricing.value().prices;
        const duration = DURATIONS.find((d) => d.key === this.chosen())!;

        return {
            duration,
            price: prices[duration.key],
            saving: savingOf(prices, duration),
            // Économie en francs par rapport aux mois payés un par un
            saved: prices.month * duration.months - prices[duration.key],
        };
    });

    // Pastille de chaque segment : "−10 %", "2 mois offerts"
    badge(key: DurationKey) {
        if (!this.pricing.hasValue()) return null;

        const duration = DURATIONS.find((d) => d.key === key)!;
        return savingBadge(savingOf(this.pricing.value().prices, duration));
    }

    // Prix ramené au mois, affiché sous chaque durée
    monthly(key: DurationKey) {
        if (!this.pricing.hasValue()) return 0;

        const duration = DURATIONS.find((d) => d.key === key)!;
        return Math.round(this.pricing.value().prices[key] / duration.months);
    }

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

    // Fin de l'accès après ce paiement, comme le calcule le serveur :
    // à partir du lendemain de la fin actuelle (ou d'aujourd'hui), plus la durée, moins un jour
    protected newEnd = computed(() => {
        const months = DURATIONS.find((d) => d.key === this.chosen())!.months;
        const today = new Date().toISOString().slice(0, 10);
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
            message: `J'ai payé ${fcfa.transform(offer.price)} pour ${offer.duration.label}. Référence : `,
        };
    });

    // Sans numéro de paiement : on demande au support comment payer
    protected askMessage = computed(() => {
        const offer = this.offer();
        if (!offer) return null;

        return {
            sujet: "Payer mon abonnement",
            message: `Bonjour, je souhaite payer ${offer.duration.label} (${fcfa.transform(offer.price)}). Comment faire ?`,
        };
    });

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
