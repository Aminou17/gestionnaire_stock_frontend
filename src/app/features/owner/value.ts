import { ShopValue } from "./owned-shop.model";

// Montant ramené à un mois de 30 jours, pour comparer des périodes de longueurs différentes
export const perMonth = (amount: number, days: number) => (days > 0 ? (amount * 30) / days : 0);

export type ShopSize = "small" | "medium" | "large";

// Taille d'une boutique selon ses ventes par jour : moins de 10, de 10 à 50, plus de 50
export const SIZES: { key: ShopSize; label: string; rule: string }[] = [
    { key: "small", label: "Petite", rule: "moins de 10 ventes par jour" },
    { key: "medium", label: "Moyenne", rule: "10 à 50 ventes par jour" },
    { key: "large", label: "Grande", rule: "plus de 50 ventes par jour" },
];

export const sizeOf = (salesCount: number, days: number): ShopSize => {
    const perDay = days > 0 ? salesCount / days : 0;
    if (perDay > 50) return "large";
    if (perDay >= 10) return "medium";
    return "small";
};

export const sizeLabel = (size: ShopSize) => SIZES.find((item) => item.key === size)!.label;

// Part de l'hébergement payée par chaque boutique, par mois : moitié selon l'activité (pages ouvertes),
// moitié selon la place prise par ses données. Sans activité ni données nulle part : parts égales.
export const monthlyCosts = (rows: ShopValue[], hostingCost: number) => {
    const views = rows.reduce((sum, row) => sum + row.page_views, 0);
    const bytes = rows.reduce((sum, row) => sum + row.data_bytes, 0);
    const costs = new Map<number, number>();

    for (const row of rows) {
        const viewShare = views > 0 ? row.page_views / views : 1 / rows.length;
        const dataShare = bytes > 0 ? row.data_bytes / bytes : 1 / rows.length;
        costs.set(row.shop_id, (hostingCost * (viewShare + dataShare)) / 2);
    }

    return costs;
};

const median = (values: number[]) => {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

// Arrondi à 500 F au-dessus, comme un prix affiché
const roundPrice = (amount: number) => Math.ceil(amount / 500) * 500;

// Prix conseillé : 3 % de la marge mensuelle de la boutique du milieu de la taille,
// jamais moins de deux fois ce qu'elle coûte, ni moins de 1 000 F
export const MARGIN_RATE = 3;
export const COST_MULTIPLE = 2;
export const MIN_PRICE = 1000;

export interface SizeOffer {
    size: ShopSize;
    label: string;
    rule: string;
    shops: number;
    margin: number;
    credits: number;
    cost: number;
    // Fourchette de 2 % à 5 % de la marge
    low: number;
    high: number;
    price: number;
}

// Une formule par taille, calculée sur les boutiques qui ont vendu pendant la période
export const sizeOffers = (
    rows: ShopValue[],
    days: number,
    costs: Map<number, number>,
): SizeOffer[] =>
    SIZES.map(({ key, label, rule }) => {
        const mine = rows.filter(
            (row) => row.sales_count > 0 && sizeOf(row.sales_count, days) === key,
        );
        const margin = median(mine.map((row) => perMonth(row.margin, days)));
        const credits = median(mine.map((row) => perMonth(row.credit_collected, days)));
        const cost = median(mine.map((row) => costs.get(row.shop_id) ?? 0));
        const price = Math.max(
            roundPrice((margin * MARGIN_RATE) / 100),
            roundPrice(cost * COST_MULTIPLE),
            MIN_PRICE,
        );

        return {
            size: key,
            label,
            rule,
            shops: mine.length,
            margin,
            credits,
            cost,
            low: roundPrice(margin * 0.02),
            high: roundPrice(margin * 0.05),
            price,
        };
    }).filter((offer) => offer.shops > 0);

// Octets lisibles : "850 Ko", "12,4 Mo"
export const readableBytes = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
    return `${(bytes / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
};
