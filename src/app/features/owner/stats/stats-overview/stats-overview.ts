import { Component, computed, inject, input } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { Avatar } from "../../../../shared/avatar/avatar";
import { Icon } from "../../../../shared/icon/icon";
import { LoadError } from "../../../../shared/load-error/load-error";
import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { StatCard } from "../../../dashboard/stat-card/stat-card";
import { OwnedShop } from "../../owned-shop.model";
import { OwnerShopService } from "../../owner-shop.service";
import { Period } from "../../period";
import { sameNameHints } from "../../same-name";
import { shopStateOf } from "../../shop-state";
import { TrendChart } from "../trend-chart/trend-chart";

type Tone = "success" | "warning" | "muted";

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

// Vue d'ensemble de la plateforme sur la période, comme le tableau de bord de Stripe :
// les chiffres clés en cartes, un graphique, puis deux classements courts
@Component({
    selector: "app-stats-overview",
    imports: [RouterLink, Avatar, Icon, LoadError, FcfaPipe, StatCard, TrendChart],
    templateUrl: "./stats-overview.html",
    styleUrl: "./stats-overview.css",
})
export class StatsOverview {
    private owner = inject(OwnerShopService);
    private fcfa = new FcfaPipe();

    period = input.required<Period>();
    shops = input.required<OwnedShop[]>();
    shopsLoading = input(false);

    overview = rxResource({
        params: () => this.period(),
        stream: ({ params }) => this.owner.getOverview(params),
    });

    usage = rxResource({
        params: () => this.period(),
        stream: ({ params }) => this.owner.getUsage(params),
    });

    // Les démos ne sont dans aucun chiffre : seulement un petit compteur en bas
    demos = rxResource({ stream: () => this.owner.getDemoStats() });

    private data = computed(() => (this.overview.hasValue() ? this.overview.value() : null));

    // Même règle que l'accueil et la page Boutiques : le nombre de boutiques payantes aujourd'hui
    paid = computed(
        () =>
            this.shops().filter((shop) => !shop.deleted_at && shopStateOf(shop).filter === "paid")
                .length,
    );

    revenueHint = computed<{ text: string; tone: Tone }>(() => {
        const data = this.data();
        if (!data) return { text: "", tone: "muted" };

        const gap = data.revenue - data.previous_revenue;
        const before = `aux ${data.days} jours d'avant`;
        if (gap > 0)
            return { text: `+${this.fcfa.transform(gap)} par rapport ${before}`, tone: "success" };
        if (gap < 0)
            return { text: `${this.fcfa.transform(gap)} par rapport ${before}`, tone: "warning" };
        return { text: `Comme les ${data.days} jours d'avant`, tone: "muted" };
    });

    paidHint = computed(() => {
        const fresh = this.data()?.new_paying ?? 0;
        return fresh > 0
            ? `${plural(fresh, "nouvelle", "nouvelles")} sur la période`
            : "Abonnement en cours";
    });

    // Part des essais finis sur la période dont la boutique a payé au moins une fois
    conversion = computed(() => {
        const data = this.data();
        if (!data || data.trials_ended === 0) return { value: "—", hint: "Aucun essai fini" };

        const rate = Math.round((data.trials_converted / data.trials_ended) * 100);
        return {
            value: `${rate} %`,
            hint: `${data.trials_converted} sur ${plural(data.trials_ended, "essai fini", "essais finis")}`,
        };
    });

    // Court, pour tenir dans une petite carte : « 3 de plus qu'avant »
    signupsHint = computed<{ text: string; tone: Tone }>(() => {
        const data = this.data();
        if (!data) return { text: "", tone: "muted" };

        const gap = data.signups - data.previous_signups;
        if (gap > 0) return { text: `${gap} de plus qu'avant`, tone: "success" };
        if (gap < 0) return { text: `${-gap} de moins qu'avant`, tone: "warning" };
        return { text: "Autant qu'avant", tone: "muted" };
    });

    // Deux boutiques du même nom : la ville, l'administrateur ou son e-mail pour les distinguer
    hints = computed(() => sameNameHints(this.shops().filter((shop) => !shop.deleted_at)));

    // Les cinq boutiques qui ont ouvert le plus de pages sur la période
    mostActive = computed(() => {
        if (!this.usage.hasValue()) return [];

        const byShop = new Map<number, { views: number; days: number }>();
        for (const row of this.usage.value().rows) {
            const total = byShop.get(row.shop_id) ?? { views: 0, days: 0 };
            total.views += row.views;
            total.days += row.views > 0 ? 1 : 0;
            byShop.set(row.shop_id, total);
        }

        const rows = this.shops()
            .filter((shop) => !shop.deleted_at && byShop.has(shop.id))
            .map((shop) => ({ shop, ...byShop.get(shop.id)! }))
            .filter((row) => row.views > 0)
            .sort((a, b) => b.views - a.views)
            .slice(0, 5);

        const max = rows[0]?.views ?? 1;
        return rows.map((row) => ({ ...row, width: Math.max(4, (row.views / max) * 100) }));
    });

    topPaying = computed(() => {
        const rows = this.data()?.top_paying ?? [];
        const max = rows[0]?.amount ?? 1;
        return rows.map((row) => ({ ...row, width: Math.max(4, (row.amount / max) * 100) }));
    });

    protected readonly formatViews = (views: number) =>
        `${views.toLocaleString("fr-FR")} page${views > 1 ? "s" : ""}`;

    reload() {
        this.overview.reload();
        this.usage.reload();
    }
}
