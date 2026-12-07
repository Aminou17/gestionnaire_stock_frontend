// Formule unique de Caissoro : prix réglés par le propriétaire, lus par la page Abonnement des boutiques

export interface Prices {
    month: number;
    quarter: number;
    year: number;
    // Par mois, pour chaque boutique en plus de la première
    extraShop: number;
}

// Pour payer à la main par Orange Money ou Moov ; null quand le propriétaire n'a rien indiqué
export interface PaymentInfo {
    orangeMoney: string | null;
    moov: string | null;
    payee: string | null;
    note: string | null;
}

export interface Pricing {
    prices: Prices;
    payment: PaymentInfo;
    // Paiement en ligne ouvert : le bouton « Payer » remplace l'écriture au support (boutiques seulement)
    online?: boolean;
}

// Vue du propriétaire : la même chose, avec la date du dernier changement
export interface OwnerPricing extends Pricing {
    updatedAt: string | null;
}

export type DurationKey = "month" | "quarter" | "year";

export interface Duration {
    key: DurationKey;
    months: number;
    label: string;
}

export const DURATIONS: Duration[] = [
    { key: "month", months: 1, label: "1 mois" },
    { key: "quarter", months: 3, label: "3 mois" },
    { key: "year", months: 12, label: "1 an" },
];

// Mêmes bornes que l'API
export const PRICE_MIN = 100;
export const PRICE_MAX = 1_000_000;
export const PAYEE_MAX = 80;
export const NOTE_MAX = 300;

export interface Saving {
    // Prix ramené à un mois, arrondi au franc
    perMonth: number;
    // Économie par rapport au prix d'un mois payé chaque mois (0 si aucune)
    percent: number;
    // Mois entiers offerts : 60 000 F de mois séparés contre 50 000 F l'an donnent 2 mois
    freeMonths: number;
    // Le prix de la durée dépasse celui des mois payés un par un
    moreExpensive: boolean;
}

export const savingOf = (prices: Prices, duration: Duration): Saving => {
    const price = prices[duration.key];
    const full = prices.month * duration.months;
    const saved = full - price;

    return {
        perMonth: Math.round(price / duration.months),
        percent: saved > 0 && full > 0 ? Math.round((saved / full) * 100) : 0,
        freeMonths: saved > 0 && prices.month > 0 ? Math.floor(saved / prices.month) : 0,
        moreExpensive: saved < 0,
    };
};

// Pastille courte d'une durée : "2 mois offerts" quand c'est vrai, sinon "−10 %"
export const savingBadge = (saving: Saving) => {
    if (saving.freeMonths >= 1) {
        return `${saving.freeMonths} mois offert${saving.freeMonths > 1 ? "s" : ""}`;
    }
    return saving.percent > 0 ? `−${saving.percent} %` : null;
};

// Au moins un numéro pour payer : sinon, la boutique passe par le support
export const hasPaymentNumber = (payment: PaymentInfo) => !!(payment.orangeMoney || payment.moov);
