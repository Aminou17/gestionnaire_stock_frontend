import { Component, computed, inject } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { Params, RouterLink } from "@angular/router";

import { HelpService } from "../../../core/help/help.service";
import { SupportService } from "../../../core/support/support.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { IconName } from "../../../shared/icon/icons";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { StatCard } from "../../dashboard/stat-card/stat-card";
import { OwnedShop } from "../owned-shop.model";
import { OwnerShopService } from "../owner-shop.service";
import { ReferralAdminService } from "../referral/referral-admin.service";
import { securityAlerts } from "../security/security-alert";
import { SecurityService } from "../security/security.service";
import { ShopStateInfo, shopStateOf } from "../shop-state";

interface TodoItem {
    label: string;
    detail: string;
    icon: IconName;
    tone: "warning" | "primary" | "danger" | "violet" | "neutral";
    link: string;
    query?: Params;
}

interface ShopRow {
    shop: OwnedShop;
    state: ShopStateInfo;
}

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

const DAY = 86_400_000;

// Accueil de l'administration, construit comme celui des boutiques : ce qui demande une action
// en bandeaux, l'argent encaissé dans la grande carte, les boutiques par état, puis deux listes
// (échéances proches et dernières inscrites)
@Component({
    selector: "app-owner-dashboard",
    imports: [RouterLink, PageHeader, Icon, FcfaPipe, StatCard],
    templateUrl: "./owner-dashboard.html",
    styleUrl: "./owner-dashboard.css",
})
export class OwnerDashboard {
    private support = inject(SupportService);
    private help = inject(HelpService);
    private referral = inject(ReferralAdminService);
    private owner = inject(OwnerShopService);
    private security = inject(SecurityService);

    private fcfa = new FcfaPipe();

    shops = rxResource({ stream: () => this.owner.getShops() });
    overview = rxResource({ stream: () => this.security.getOverview() });
    revenue = rxResource({ stream: () => this.owner.getRevenue() });
    health = rxResource({ stream: () => this.owner.getHealth() });

    // « Mercredi 9 décembre 2026 », comme sur l'accueil des boutiques
    protected today = (() => {
        const text = new Date().toLocaleDateString("fr-FR", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
        });
        return text.charAt(0).toUpperCase() + text.slice(1);
    })();

    // Les supprimées ne comptent nulle part sur l'accueil
    private rows = computed<ShopRow[]>(() =>
        (this.shops.hasValue() ? this.shops.value() : [])
            .filter((shop) => !shop.deleted_at)
            .map((shop) => ({ shop, state: shopStateOf(shop) })),
    );

    private states = computed(() => this.rows().map((row) => row.state));

    // Les mêmes nombres que les filtres de la page Boutiques
    private count = (test: (state: ReturnType<typeof shopStateOf>) => boolean) =>
        this.states().filter(test).length;

    paid = computed(() => this.count((state) => state.filter === "paid"));
    trial = computed(() => this.count((state) => state.filter === "trial"));
    followUp = computed(() => this.count((state) => state.filter === "follow_up"));

    private trialsEnding = computed(() =>
        this.count((state) => state.filter === "trial" && state.soon),
    );
    private paidEnding = computed(() =>
        this.count((state) => state.filter === "paid" && state.soon),
    );

    // Inscrites depuis le 1er du mois
    newThisMonth = computed(() => {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
        return this.rows().filter((row) => new Date(row.shop.created_at).getTime() >= start).length;
    });

    // Essais et abonnements qui finissent dans les 7 jours, le plus proche d'abord
    endingSoon = computed(() =>
        this.rows()
            .filter(
                (row) =>
                    (row.state.filter === "trial" || row.state.filter === "paid") && row.state.soon,
            )
            .sort((a, b) => this.endOf(a.shop) - this.endOf(b.shop))
            .slice(0, 5),
    );

    // Les cinq dernières inscrites
    latest = computed(() =>
        [...this.rows()]
            .sort((a, b) => b.shop.created_at.localeCompare(a.shop.created_at))
            .slice(0, 5),
    );

    // Ce mois-ci comparé au mois dernier, sous le montant de la grande carte
    revenueHint = computed<{ text: string; tone: "success" | "warning" | "muted" }>(() => {
        if (!this.revenue.hasValue()) return { text: "", tone: "muted" };
        const { this_month, last_month } = this.revenue.value();
        const money = (value: number) => this.fcfa.transform(value);
        if (this_month > last_month) {
            return {
                text: `+${money(this_month - last_month)} par rapport au mois dernier`,
                tone: "success",
            };
        }
        if (this_month < last_month) {
            return { text: `Mois dernier : ${money(last_month)}`, tone: "warning" };
        }
        return { text: `Comme le mois dernier`, tone: "muted" };
    });

    private endOf(shop: OwnedShop) {
        const end = shop.access_ends_at ?? shop.trial_ends_at;
        return end ? new Date(end).getTime() : Infinity;
    }

    // « dans 3 jours », « demain »
    protected left(shop: OwnedShop) {
        const days = Math.ceil((this.endOf(shop) - Date.now()) / DAY);
        if (days <= 1) return "demain";
        return `dans ${days} jours`;
    }

    protected since(shop: OwnedShop) {
        return new Date(shop.created_at).toLocaleDateString("fr-FR", {
            day: "numeric",
            month: "short",
        });
    }

    private almostUnused = computed(() =>
        this.health.hasValue()
            ? this.health.value().filter((shop) => shop.health === "red").length
            : 0,
    );

    // Une ligne sur la sécurité, seulement quand c'est vraiment suspect (même règle que la page Sécurité)
    private alerts = computed(() =>
        this.overview.hasValue() ? securityAlerts(this.overview.value()) : [],
    );

    // Les sujets les plus urgents d'abord : clients à relancer, argent dû, personnes qui attendent
    todo = computed(() => {
        const items: TodoItem[] = [];
        const followUp = this.followUp();
        const trialsEnding = this.trialsEnding();
        const paidEnding = this.paidEnding();
        const payouts = this.referral.openPayouts();
        const unread = this.support.unread();
        const helpOpen = this.help.open();
        const unused = this.almostUnused();
        const alerts = this.alerts();

        if (followUp > 0) {
            items.push({
                label: plural(followUp, "boutique à relancer", "boutiques à relancer"),
                detail: "Essai terminé ou abonnement impayé",
                icon: "alert",
                tone: "warning",
                link: "/owner/shops",
                query: { vue: "follow_up" },
            });
        }
        if (payouts > 0) {
            items.push({
                label: plural(
                    payouts,
                    "retrait de partenaire à verser",
                    "retraits de partenaires à verser",
                ),
                detail: "À verser sous 3 jours ouvrés",
                icon: "wallet",
                tone: "warning",
                link: "/owner/referrers",
            });
        }
        if (unread > 0) {
            items.push({
                label: plural(unread, "message non lu", "messages non lus"),
                detail: "Envoyés par les boutiques",
                icon: "message",
                tone: "primary",
                link: "/owner/support",
            });
        }
        if (helpOpen > 0) {
            items.push({
                label: plural(helpOpen, "demande d'aide à traiter", "demandes d'aide à traiter"),
                detail: "Envoyées sans compte, depuis le site",
                icon: "help",
                tone: "violet",
                link: "/owner/support",
                query: { onglet: "sans-compte" },
            });
        }
        if (trialsEnding > 0) {
            items.push({
                label:
                    plural(trialsEnding, "essai se termine", "essais se terminent") +
                    " dans les 7 jours",
                detail: "Bon moment pour proposer l'abonnement",
                icon: "clock",
                tone: "warning",
                link: "/owner/shops",
                query: { vue: "trial" },
            });
        }
        if (paidEnding > 0) {
            items.push({
                label:
                    plural(paidEnding, "abonnement arrive", "abonnements arrivent") +
                    " à échéance dans les 7 jours",
                detail: "Rappeler de renouveler",
                icon: "card",
                tone: "primary",
                link: "/owner/subscriptions",
            });
        }
        if (unused > 0) {
            items.push({
                label: plural(
                    unused,
                    "boutique presque plus utilisée",
                    "boutiques presque plus utilisées",
                ),
                detail: "Sur les 14 derniers jours",
                icon: "trending-down",
                tone: "neutral",
                link: "/owner/stats",
                query: { onglet: "sante" },
            });
        }
        if (alerts.length > 0) {
            items.push({
                label: "Sécurité à vérifier",
                detail: alerts.join(", "),
                icon: "shield",
                tone: "danger",
                link: "/owner/security",
            });
        }
        return items;
    });
}
