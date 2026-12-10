import { FailedLogin, LockedAccount, SecurityEvent } from "../security.model";
import { apiLabel } from "../../page-labels";
import { EventTone, eventIcon, eventLabel, eventTone } from "../security-events";
import { SecurityRow } from "../security-table/security-table";

export type FilterName = "shop" | "search" | "period";

// Les types du journal, tels qu'ils apparaissent dans l'adresse (?type=echecs)
export type JournalType =
    "tout" | "echecs" | "bloques" | "refuses" | "mots-de-passe" | "administration";

export interface JournalConfig {
    value: JournalType;
    label: string;
    // Pastille de couleur devant le libellé du filtre
    tone: EventTone;
    // Route de l'API sous /security, et ses paramètres propres (type d'événement)
    path: string;
    params: Record<string, string>;
    filters: FilterName[];
    exportName: string;
    emptyText: string;
    toRows: (data: unknown[]) => SecurityRow[];
    // Les comptes bloqués ne se lisent pas par jour : une liste simple
    grouped: boolean;
    // Phrase qui explique la liste, affichée au-dessus
    note?: string;
}

const failedLoginRows = (data: FailedLogin[]): SecurityRow[] =>
    data.map((login) => ({
        id: login.id,
        label: "Connexion échouée",
        tone: "danger",
        icon: "lock",
        account: login.email ?? "Adresse inconnue",
        shop: login.shop_name,
        ip: login.ip_address,
        device: login.device,
        when: login.created_at,
        note: login.suspicious ? "Adresse suspecte" : null,
    }));

// Temps restant avant la fin du blocage, en mots courts
const remaining = (until: string) => {
    const minutes = Math.max(1, Math.ceil((new Date(until).getTime() - Date.now()) / 60000));
    if (minutes < 60) return `Libre dans ${minutes} min`;

    const hours = Math.floor(minutes / 60);
    return `Libre dans ${hours} h ${String(minutes % 60).padStart(2, "0")}`;
};

const lockedRows = (data: LockedAccount[]): SecurityRow[] =>
    data.map((account) => ({
        id: account.id,
        label: `Bloqué après ${account.failed_logins} essais`,
        tone: "warning",
        icon: "ban",
        account: account.email,
        shop: account.shop_name,
        ip: null,
        device: null,
        when: account.locked_until,
        note: remaining(account.locked_until),
        unlockId: account.id,
    }));

const eventRows = (data: SecurityEvent[]): SecurityRow[] =>
    data.map((event) => {
        const path = event.action === "ACCESS_DENIED" ? event.details?.["path"] : null;
        // Les actions du propriétaire sur une boutique n'ont pas de boutique liée : son nom est dans le détail
        const shopName = event.shop_name ?? event.details?.["name"];

        return {
            id: event.id,
            label: eventLabel(event.action),
            tone: eventTone(event),
            icon: eventIcon(event.action),
            account: event.email ?? event.user_name,
            shop: typeof shopName === "string" ? shopName : null,
            ip: event.ip_address,
            device: event.device,
            when: event.created_at,
            note: typeof path === "string" ? apiLabel(path) : null,
            raw: event,
        };
    });

// Une partie du journal d'audit, lue par la route /security/events
const events = (
    value: JournalType,
    label: string,
    tone: EventTone,
    type: string,
    emptyText: string,
    note?: string,
): JournalConfig => ({
    value,
    label,
    tone,
    path: "events",
    params: { type },
    filters: ["shop", "search", "period"],
    exportName: `journal-${value}`,
    emptyText,
    toRows: (data) => eventRows(data as SecurityEvent[]),
    grouped: true,
    note,
});

export const JOURNAL_TYPES: JournalConfig[] = [
    events("tout", "Tous", "primary", "all", "Aucune activité enregistrée."),
    {
        value: "echecs",
        label: "Connexions échouées",
        tone: "danger",
        path: "failed-logins",
        params: { view: "list" },
        filters: ["shop", "search", "period"],
        exportName: "connexions-echouees",
        emptyText: "Aucune connexion échouée enregistrée.",
        toRows: (data) => failedLoginRows(data as FailedLogin[]),
        grouped: true,
    },
    {
        value: "bloques",
        label: "Comptes bloqués",
        tone: "warning",
        path: "locked-accounts",
        params: {},
        filters: ["shop", "search"],
        exportName: "comptes-bloques",
        emptyText: "Aucun compte n'est bloqué en ce moment.",
        toRows: (data) => lockedRows(data as LockedAccount[]),
        grouped: false,
    },
    events(
        "refuses",
        "Accès refusés",
        "neutral",
        "denied",
        "Aucun accès refusé enregistré.",
        "Surtout des employés qui ouvrent une page réservée : c'est normal.",
    ),
    events(
        "mots-de-passe",
        "Mots de passe",
        "success",
        "password",
        "Aucun changement de mot de passe enregistré.",
    ),
    events(
        "administration",
        "Administration",
        "primary",
        "admin",
        "Aucune action de l'administration enregistrée.",
    ),
];

// Type inconnu dans l'adresse : on montre tout
export const journalType = (value: string | null) =>
    JOURNAL_TYPES.find((type) => type.value === value) ?? JOURNAL_TYPES[0];

// Une adresse IP n'a que des chiffres, des points ou deux-points ; le reste est cherché comme e-mail
export const looksLikeIp = (text: string) =>
    /^[\d.]+$/.test(text) || (text.includes(":") && /^[0-9a-f.:]+$/i.test(text));
