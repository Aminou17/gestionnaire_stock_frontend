import { Referrer } from "./referral.model";

export type Tone = "success" | "warning" | "neutral" | "primary" | "violet" | "danger";

// État d'un partenaire, en une pastille : suspendu, invitation jamais ouverte, ou actif
export const referrerState = (referrer: Referrer): { label: string; tone: Tone } => {
    if (referrer.status === "SUSPENDED") return { label: "Suspendu", tone: "neutral" };
    if (!referrer.hasPassword) return { label: "Invitation en attente", tone: "warning" };
    return { label: "Actif", tone: "success" };
};

export const initials = (person: { firstName: string; lastName: string }) =>
    ((person.firstName[0] ?? "") + (person.lastName[0] ?? "")).toUpperCase();

// Jours ouvrés (lundi à vendredi) écoulés depuis une date : un retrait se verse sous 3 jours ouvrés
export const businessDaysSince = (from: string | Date, now = new Date()) => {
    const day = new Date(from);
    day.setHours(0, 0, 0, 0);
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    let count = 0;
    while (day < today) {
        day.setDate(day.getDate() + 1);
        const weekDay = day.getDay();
        if (weekDay !== 0 && weekDay !== 6) count++;
    }
    return count;
};

export const PAYOUT_DELAY_DAYS = 3;
