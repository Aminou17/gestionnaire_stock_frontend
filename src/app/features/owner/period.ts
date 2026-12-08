import { isoDay } from "./usage-days";

// Période choisie par le propriétaire : deux dates incluses, au format AAAA-MM-JJ
export interface Period {
    from: string;
    to: string;
}

// Une période d'un an au plus, comme l'API
export const MAX_PERIOD_DAYS = 366;

// "2026-11-05" devient le 5 novembre 2026 à minuit, heure locale
export const parseDay = (day: string) => {
    const [year, month, date] = day.split("-").map(Number);
    return new Date(year, month - 1, date);
};

// Nombre de jours de la période, les deux bouts compris
export const periodDays = (period: Period) =>
    Math.round((parseDay(period.to).getTime() - parseDay(period.from).getTime()) / 86_400_000) + 1;

// Les N derniers jours, aujourd'hui compris
export const lastPeriod = (days: number, today = new Date()): Period => ({
    from: isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1))),
    to: isoDay(today),
});

// Du 1er du mois à aujourd'hui
export const thisMonth = (today = new Date()): Period => ({
    from: isoDay(new Date(today.getFullYear(), today.getMonth(), 1)),
    to: isoDay(today),
});

// Le mois précédent en entier
export const lastMonth = (today = new Date()): Period => ({
    from: isoDay(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
    to: isoDay(new Date(today.getFullYear(), today.getMonth(), 0)),
});

export const samePeriod = (a: Period, b: Period) => a.from === b.from && a.to === b.to;

// Raison pour laquelle deux dates ne forment pas une période ; null si elles conviennent
export const periodProblem = (period: Period) => {
    if (!period.from || !period.to) return "Choisissez les deux dates.";
    if (period.from > period.to) return "La première date doit venir avant la seconde.";
    if (periodDays(period) > MAX_PERIOD_DAYS) return "Un an au plus.";
    return null;
};
