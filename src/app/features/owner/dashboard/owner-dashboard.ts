import { Component, computed, inject } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { Params, RouterLink } from "@angular/router";

import { AuthService } from "../../../core/auth/auth.service";
import { HelpService } from "../../../core/help/help.service";
import { SupportService } from "../../../core/support/support.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { IconName } from "../../../shared/icon/icons";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { OwnerShopService } from "../owner-shop.service";
import { ReferralAdminService } from "../referral/referral-admin.service";
import { securityAlerts } from "../security/security-alert";
import { SecurityService } from "../security/security.service";
import { shopStateOf } from "../shop-state";

interface TodoItem {
    label: string;
    detail: string;
    icon: IconName;
    tone: "warning" | "primary" | "neutral";
    link: string;
    query?: Params;
}

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

// Page d'accueil de l'administration : quatre chiffres, puis ce qui demande une action,
// regroupé par sujet. Chaque ligne ouvre la page où l'on agit
@Component({
    selector: "app-owner-dashboard",
    imports: [RouterLink, PageHeader, Icon, FcfaPipe],
    templateUrl: "./owner-dashboard.html",
    styleUrls: ["../owner-kpis.css", "./owner-dashboard.css"],
})
export class OwnerDashboard {
    private auth = inject(AuthService);
    private support = inject(SupportService);
    private help = inject(HelpService);
    private referral = inject(ReferralAdminService);
    private owner = inject(OwnerShopService);
    private security = inject(SecurityService);

    shops = rxResource({ stream: () => this.owner.getShops() });
    overview = rxResource({ stream: () => this.security.getOverview() });
    revenue = rxResource({ stream: () => this.owner.getRevenue() });
    health = rxResource({ stream: () => this.owner.getHealth() });

    // Le prénom seul, comme les grands logiciels
    protected greeting = computed(() => {
        const first = this.auth.user()?.name?.trim().split(/\s+/)[0];
        return first ? `Bonjour, ${first}` : "Bonjour";
    });

    // Les supprimées ne comptent nulle part sur l'accueil
    private states = computed(() =>
        (this.shops.hasValue() ? this.shops.value() : [])
            .filter((shop) => !shop.deleted_at)
            .map((shop) => shopStateOf(shop)),
    );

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
                icon: "message",
                tone: "primary",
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
                tone: "primary",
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
            });
        }
        if (alerts.length > 0) {
            items.push({
                label: "Sécurité à vérifier",
                detail: alerts.join(", "),
                icon: "shield",
                tone: "warning",
                link: "/owner/security",
            });
        }
        return items;
    });
}
