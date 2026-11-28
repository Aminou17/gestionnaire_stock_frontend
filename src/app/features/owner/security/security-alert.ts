import { SecurityOverview } from "./security.model";

// Seuils d'une vraie alerte : en dessous, ce sont surtout des fautes de frappe
export const FAILED_LOGINS_ALERT = 10;
export const ACCOUNT_FAILURES_ALERT = 5;

type AlertFigures = Pick<
    SecurityOverview,
    "failedLogins24h" | "lockedAccounts" | "topAccountFailures24h"
>;

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

// Raisons de s'inquiéter, vide quand tout est normal. Utilisé par la page Sécurité et par l'accueil.
// Les accès refusés n'en font jamais partie : ce sont des employés qui ouvrent une page réservée.
export const securityAlerts = (figures: AlertFigures): string[] => {
    const reasons: string[] = [];
    const perAccount = figures.topAccountFailures24h ?? 0;

    if (figures.lockedAccounts > 0) {
        reasons.push(plural(figures.lockedAccounts, "compte bloqué", "comptes bloqués"));
    }
    if (figures.failedLogins24h >= FAILED_LOGINS_ALERT) {
        reasons.push(`${figures.failedLogins24h} échecs de connexion en 24 heures`);
    }
    if (perAccount > ACCOUNT_FAILURES_ALERT) {
        reasons.push(`${perAccount} échecs sur un même compte`);
    }
    return reasons;
};
