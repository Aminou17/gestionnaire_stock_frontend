import { PlatformDay } from "../owned-shop.model";
import { parseDay } from "../period";

export type BucketSize = "day" | "week" | "month";

// Une barre du graphique : un jour, une semaine ou un mois
export interface StatsBucket {
    start: Date;
    end: Date;
    revenue: number;
    signups: number;
}

// Un mois de barres se lit encore jour par jour ; au-delà, par semaine, puis par mois
export const bucketSize = (days: number): BucketSize => {
    if (days <= 31) return "day";
    if (days <= 120) return "week";
    return "month";
};

// Regroupe les jours de l'API (déjà triés et sans trou) en barres.
// Les semaines partent de la fin, comme l'activité des boutiques : la dernière barre est la semaine en cours.
export const toBuckets = (daily: PlatformDay[], size: BucketSize): StatsBucket[] => {
    const buckets: StatsBucket[] = [];

    daily.forEach((point, index) => {
        const date = parseDay(point.day);
        const last = buckets[buckets.length - 1];

        const startsNew =
            !last ||
            size === "day" ||
            (size === "week" && (daily.length - index) % 7 === 0) ||
            (size === "month" && date.getMonth() !== last.start.getMonth());

        if (startsNew) {
            buckets.push({
                start: date,
                end: date,
                revenue: point.revenue,
                signups: point.signups,
            });
        } else {
            last.end = date;
            last.revenue += point.revenue;
            last.signups += point.signups;
        }
    });

    return buckets;
};

// Montant court pour l'axe : 12 500 devient « 12,5k », 1 250 000 devient « 1,3M »
export const shortAmount = (value: number) => {
    const compact = (n: number) =>
        n
            .toFixed(n >= 100 ? 0 : 1)
            .replace(/\.0$/, "")
            .replace(".", ",");

    if (value >= 1_000_000) return `${compact(value / 1_000_000)}M`;
    if (value >= 1000) return `${compact(value / 1000)}k`;
    return String(value);
};

// Écart avec la période d'avant, en pourcentage arrondi ; null quand il n'y avait rien avant
export const change = (current: number, previous: number) =>
    previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;
