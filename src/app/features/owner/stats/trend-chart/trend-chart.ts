import { DatePipe } from "@angular/common";
import { Component, computed, input, signal } from "@angular/core";

import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { PlatformDay } from "../../owned-shop.model";
import { bucketSize, shortAmount, StatsBucket, toBuckets } from "../stats-buckets";

type Metric = "revenue" | "signups";

// Haut de l'échelle arrondi pour que l'axe se lise bien : 23 500 donne 25 000, 3 donne 4
const niceTop = (max: number) => {
    if (max <= 0) return 1;
    if (max <= 4) return max <= 2 ? 2 : 4;

    const magnitude = 10 ** Math.floor(Math.log10(max));
    const step = [1, 2, 2.5, 5, 10].find((n) => n * magnitude >= max) ?? 10;
    return step * magnitude;
};

// Graphique de la période, comme celui de Stripe : une barre par jour, semaine ou mois,
// l'argent encaissé ou les inscriptions au choix, le détail d'une barre au survol ou au toucher
@Component({
    selector: "app-trend-chart",
    imports: [DatePipe, FcfaPipe],
    templateUrl: "./trend-chart.html",
    styleUrl: "./trend-chart.css",
})
export class TrendChart {
    daily = input.required<PlatformDay[]>();

    metric = signal<Metric>("revenue");
    active = signal<number | null>(null);

    size = computed(() => bucketSize(this.daily().length));
    buckets = computed(() => toBuckets(this.daily(), this.size()));

    private values = computed(() => this.buckets().map((bucket) => bucket[this.metric()]));

    top = computed(() => niceTop(Math.max(0, ...this.values())));
    isEmpty = computed(() => this.values().every((value) => value === 0));

    topLabel = computed(() =>
        this.metric() === "revenue" ? shortAmount(this.top()) : String(this.top()),
    );

    // Trois dates sous l'axe : le début, le milieu et la fin
    ticks = computed(() => {
        const buckets = this.buckets();
        if (buckets.length === 0) return [];
        const middle = buckets[Math.floor((buckets.length - 1) / 2)];
        return [buckets[0], middle, buckets[buckets.length - 1]];
    });

    // Lu par les lecteurs d'écran à la place des barres
    summary = computed(() => {
        const unit = { day: "jour", week: "semaine", month: "mois" }[this.size()];
        const what = this.metric() === "revenue" ? "Argent encaissé" : "Boutiques inscrites";
        return `${what} par ${unit} : ${this.values().join(", ")}`;
    });

    protected height(bucket: StatsBucket) {
        return (bucket[this.metric()] / this.top()) * 100;
    }

    choose(metric: Metric) {
        this.metric.set(metric);
        this.active.set(null);
    }

    // Au toucher, une barre reste ouverte jusqu'au toucher suivant
    toggle(index: number) {
        this.active.set(this.active() === index ? null : index);
    }
}
