import { Component, computed, inject, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";

import { PageHeader } from "../../../layout/page-header/page-header";
import { EmptyState } from "../../../shared/empty-state/empty-state";
import { Icon } from "../../../shared/icon/icon";
import { WhatsappIcon } from "../../../shared/icon/whatsapp-icon";
import { Pagination, clientPaging } from "../../../shared/pagination/pagination";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";
import { OwnerShopService } from "../owner-shop.service";
import { PaymentsList } from "../payments-list/payments-list";
import { PricingForm } from "../pricing-form/pricing-form";
import { sameNameHints } from "../same-name";
import { StateTone } from "../shop-state";
import { SubscriptionView, inView, subscriptionRows } from "./subscription-rows";

type Tab = "abonnements" | "paiements" | "tarifs";
const TABS: Tab[] = ["abonnements", "paiements", "tarifs"];

const VIEWS: { id: Exclude<SubscriptionView, "all">; label: string; tone: StateTone }[] = [
    { id: "soon", label: "Fin dans 7 jours", tone: "primary" },
    { id: "follow_up", label: "À relancer", tone: "warning" },
    { id: "paid", label: "Payantes", tone: "success" },
    { id: "trial", label: "En essai", tone: "primary" },
    { id: "free", label: "Accès libre", tone: "neutral" },
    { id: "suspended", label: "Suspendues", tone: "neutral" },
];

// Abonnements des boutiques, comme Stripe Billing : qui paie et quand ça finit, l'argent reçu, et les prix.
// Un onglet à la fois ; l'onglet choisi est gardé dans l'adresse (?onglet=paiements).
@Component({
    selector: "app-subscriptions",
    imports: [
        RouterLink,
        PageHeader,
        EmptyState,
        Icon,
        WhatsappIcon,
        Pagination,
        FcfaPipe,
        ShopDatePipe,
        PaymentsList,
        PricingForm,
    ],
    templateUrl: "./subscriptions.html",
    styleUrl: "./subscriptions.css",
})
export class Subscriptions {
    private owner = inject(OwnerShopService);
    private router = inject(Router);
    private route = inject(ActivatedRoute);

    tab = signal<Tab>(this.initialTab());

    private initialTab(): Tab {
        const wanted = this.route.snapshot.queryParamMap.get("onglet") as Tab;
        return TABS.includes(wanted) ? wanted : "abonnements";
    }

    setTab(tab: Tab) {
        this.tab.set(tab);
        void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { onglet: tab === "abonnements" ? null : tab },
            replaceUrl: true,
        });
    }

    shops = rxResource({ stream: () => this.owner.getShops() });
    revenue = rxResource({ stream: () => this.owner.getRevenue() });
    switchState = rxResource({ stream: () => this.owner.getSubscriptions() });

    // Paiements coupés : les boutiques n'ont rien à payer, on le dit en haut de la page
    paymentsOff = computed(() => this.switchState.hasValue() && !this.switchState.value().enabled);

    private rows = computed(() =>
        subscriptionRows(this.shops.hasValue() ? this.shops.value() : []),
    );

    countOf = (view: SubscriptionView) => this.rows().filter((row) => inView(row, view)).length;

    // Les puces vides sont cachées, sauf celle qui est choisie
    views = computed(() =>
        VIEWS.map((item) => ({ ...item, count: this.countOf(item.id) })).filter(
            (item) => item.count > 0 || this.view() === item.id,
        ),
    );

    view = signal<SubscriptionView>("all");
    search = signal("");

    setView(value: string) {
        this.view.set(value as SubscriptionView);
    }

    list = computed(() => {
        const term = this.search().trim().toLowerCase();
        return this.rows().filter(
            (row) =>
                inView(row, this.view()) &&
                (!term ||
                    [row.shop.name, row.shop.admin_name, row.shop.city, row.shop.phone].some(
                        (value) => value?.toLowerCase().includes(term),
                    )),
        );
    });

    paging = clientPaging(
        () => this.list(),
        "subscriptions",
        () => this.search() + this.view(),
    );

    // Les trois chiffres du haut
    paidCount = computed(() => this.countOf("paid"));
    followUpCount = computed(() => this.countOf("follow_up"));
    soonCount = computed(() => this.countOf("soon"));

    // Deux boutiques du même nom : la ville ou l'administrateur pour les distinguer
    private hints = computed(() => sameNameHints(this.rows().map((row) => row.shop)));

    subtitle(shopId: number, adminName: string | null, city: string | null) {
        return this.hints().get(shopId) ?? ([adminName, city].filter(Boolean).join(" · ") || "");
    }

    // Fin d'accès : le dernier jour où la boutique travaille, sans la grâce
    lastDay(endsAt: string | null) {
        return endsAt ? new Date(new Date(endsAt).getTime() - 1000) : null;
    }
}
