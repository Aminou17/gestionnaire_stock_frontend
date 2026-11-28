import { FailedLogin, FailedLoginIp, LockedAccount, SecurityEvent } from "../security.model";
import type { IconName } from "../../../../shared/icon/icons";
import { apiLabel } from "../../page-labels";
import { RowTone, SecurityRow, TableHeadings } from "../security-table/security-table";

export type FilterName = "shop" | "email" | "ip" | "period";

// Les types du journal, tels qu'ils apparaissent dans l'adresse (?type=echecs)
export type JournalType =
    | "tout"
    | "echecs"
    | "par-ip"
    | "bloques"
    | "refuses"
    | "mots-de-passe"
    | "connexions"
    | "boutiques";

export interface JournalConfig {
    value: JournalType;
    label: string;
    // Route de l'API sous /security, et ses paramètres propres (type d'événement, regroupement)
    path: string;
    params: Record<string, string>;
    filters: FilterName[];
    exportName: string;
    headings: TableHeadings;
    emptyText: string;
    toRows: (data: unknown[]) => SecurityRow[];
    // Seuls les événements ouvrent un détail
    clickable: boolean;
    // Phrase qui explique la liste, affichée au-dessus
    note?: string;
}

// Libellés courts : ceux du journal des boutiques sont des phrases entières
export const EVENT_LABELS: Record<string, string> = {
    ACCESS_DENIED: "Accès refusé",
    PASSWORD_CHANGED: "Mot de passe changé",
    PASSWORD_CHANGE_FAILED: "Changement refusé",
    USER_PASSWORD_RESET: "Mot de passe réinitialisé",
    PASSWORD_RESET_REQUESTED: "Réinitialisation demandée",
    PASSWORD_RESET_COMPLETED: "Réinitialisation terminée",
    SHOP_ADMIN_RESET_LINK_SENT: "Lien envoyé à l'administrateur",
    SHOP_ADMIN_TEMP_PASSWORD_SET: "Mot de passe provisoire",
    TWO_FACTOR_ENABLED: "Double authentification activée",
    TWO_FACTOR_DISABLED: "Double authentification désactivée",
    TWO_FACTOR_FAILED: "Code incorrect",
    SHOP_CREATED: "Boutique créée",
    ANNOUNCEMENT_CREATED: "Message envoyé aux boutiques",
    ANNOUNCEMENT_UPDATED: "Message programmé modifié",
    ANNOUNCEMENT_CANCELLED: "Message programmé annulé",
    SHOP_REGISTERED: "Boutique inscrite",
    SHOP_SUSPENDED: "Boutique suspendue",
    SHOP_ACTIVATED: "Boutique réactivée",
    SHOP_DELETED: "Boutique supprimée",
    SHOP_RESTORED: "Boutique restaurée",
    SHOP_TRIAL_CHANGED: "Essai modifié",
    SHOP_PAID_UNTIL_CHANGED: "Paiement enregistré",
    AUTH_LOGIN_SUCCEEDED: "Connexion réussie",
    AUTH_LOGIN_FAILED: "Connexion échouée",
    AUTH_EMAIL_VERIFIED: "E-mail confirmé",
    AUTH_LOGOUT_ALL: "Déconnexion de tous les appareils",
    MAIL_SETTINGS_UPDATED: "E-mail d'envoi modifié",
    MAIL_SETTINGS_REMOVED: "E-mail d'envoi retiré",
    MAIL_TEST_SENT: "E-mail de test envoyé",
};

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

const failedLoginRows = (data: FailedLogin[]): SecurityRow[] =>
    data.map((login) => ({
        id: login.id,
        icon: "alert",
        tone: login.suspicious ? "danger" : "warning",
        title: login.email ?? "Adresse inconnue",
        subtitle: null,
        shop: login.shop_name,
        detail: login.ip_address,
        badge: login.suspicious
            ? { label: "Suspecte", tone: "danger" }
            : { label: "Échec", tone: "neutral" },
        when: login.created_at,
    }));

const ipRows = (data: FailedLoginIp[]): SecurityRow[] =>
    data.map((group) => ({
        id: group.ip_address ?? "inconnue",
        icon: "shield",
        tone: group.suspicious ? "danger" : "neutral",
        title: group.ip_address ?? "Adresse inconnue",
        subtitle: plural(group.emails, "adresse e-mail essayée", "adresses e-mail essayées"),
        shop: group.shops > 0 ? plural(group.shops, "boutique", "boutiques") : null,
        detail: plural(group.attempts, "échec", "échecs"),
        badge: group.suspicious ? { label: "Suspecte", tone: "danger" } : null,
        when: group.last_attempt_at,
    }));

// Temps restant avant la fin du blocage, en mots courts
const remaining = (until: string) => {
    const minutes = Math.max(1, Math.ceil((new Date(until).getTime() - Date.now()) / 60000));
    if (minutes < 60) return `dans ${minutes} min`;

    const hours = Math.floor(minutes / 60);
    return `dans ${hours} h ${String(minutes % 60).padStart(2, "0")}`;
};

const lockedRows = (data: LockedAccount[]): SecurityRow[] =>
    data.map((account) => ({
        id: account.id,
        icon: "ban",
        tone: "warning",
        title: account.name,
        subtitle: account.email,
        shop: account.shop_name,
        detail: plural(account.failed_logins, "échec", "échecs"),
        badge: { label: "Bloqué", tone: "warning" },
        when: account.locked_until,
        note: remaining(account.locked_until),
    }));

const eventIcon = (action: string): IconName =>
    action.startsWith("SHOP_") && !action.includes("ADMIN")
        ? "store"
        : action.startsWith("AUTH_")
          ? "user"
          : action.startsWith("MAIL_")
            ? "mail"
            : "key";

const eventRows = (data: SecurityEvent[]): SecurityRow[] =>
    data.map((event) => {
        const denied = event.action === "ACCESS_DENIED";
        const path = denied ? String(event.details?.["path"] ?? "") : "";
        // Un accès refusé est presque toujours un employé sur une page réservée : rien d'alarmant
        const tone: RowTone = denied
            ? "neutral"
            : event.result === "FAILURE"
              ? "danger"
              : "success";

        return {
            id: event.id,
            icon: denied ? "ban" : eventIcon(event.action),
            tone,
            title: EVENT_LABELS[event.action] ?? event.action,
            subtitle:
                [event.email ?? event.user_name, path ? apiLabel(path) : ""]
                    .filter(Boolean)
                    .join(" · ") || null,
            // Les actions du propriétaire sur une boutique n'ont pas de boutique liée : on lit son nom dans le détail
            shop:
                event.shop_name ??
                (typeof event.details?.["name"] === "string" ? event.details["name"] : null),
            detail: event.ip_address,
            badge: {
                label: denied ? "Refusé" : event.result === "FAILURE" ? "Échec" : "Réussi",
                tone,
            },
            when: event.created_at,
            raw: event,
        };
    });

const EVENT_HEADINGS: TableHeadings = {
    main: "Activité",
    shop: "Boutique",
    detail: "Adresse IP",
    when: "Date",
};

// Une partie du journal d'audit, lue par la route /security/events
const events = (
    value: JournalType,
    label: string,
    type: string,
    emptyText: string,
    note?: string,
): JournalConfig => ({
    value,
    label,
    path: "events",
    params: { type },
    filters: ["shop", "email", "ip", "period"],
    exportName: `journal-${value}`,
    headings: EVENT_HEADINGS,
    emptyText,
    toRows: (data) => eventRows(data as SecurityEvent[]),
    clickable: true,
    note,
});

export const JOURNAL_TYPES: JournalConfig[] = [
    events("tout", "Tous", "all", "Aucune activité enregistrée."),
    {
        value: "echecs",
        label: "Connexions échouées",
        path: "failed-logins",
        params: { view: "list" },
        filters: ["shop", "email", "ip", "period"],
        exportName: "connexions-echouees",
        headings: {
            main: "Adresse e-mail essayée",
            shop: "Boutique",
            detail: "Adresse IP",
            when: "Date",
        },
        emptyText: "Aucune connexion échouée enregistrée.",
        toRows: (data) => failedLoginRows(data as FailedLogin[]),
        clickable: false,
    },
    {
        value: "par-ip",
        label: "Échecs par adresse IP",
        path: "failed-logins",
        params: { view: "ip" },
        filters: ["shop", "email", "ip", "period"],
        exportName: "echecs-par-adresse-ip",
        headings: {
            main: "Adresse IP",
            shop: "Boutiques",
            detail: "Échecs",
            when: "Dernière tentative",
        },
        emptyText: "Aucune connexion échouée enregistrée.",
        toRows: (data) => ipRows(data as FailedLoginIp[]),
        clickable: false,
    },
    {
        value: "bloques",
        label: "Comptes bloqués",
        path: "locked-accounts",
        params: {},
        filters: ["shop", "email"],
        exportName: "comptes-bloques",
        headings: {
            main: "Compte",
            shop: "Boutique",
            detail: "Tentatives",
            when: "Fin du blocage",
        },
        emptyText: "Aucun compte n'est bloqué en ce moment.",
        toRows: (data) => lockedRows(data as LockedAccount[]),
        clickable: false,
    },
    events(
        "refuses",
        "Accès refusés",
        "denied",
        "Aucun accès refusé enregistré.",
        "Surtout des employés qui ouvrent une page réservée : c'est normal.",
    ),
    events(
        "mots-de-passe",
        "Mots de passe",
        "password",
        "Aucun changement ni réinitialisation de mot de passe enregistré.",
    ),
    events("connexions", "Connexions", "logins", "Aucune connexion enregistrée."),
    events("boutiques", "Boutiques", "shops", "Aucune action sur les boutiques enregistrée."),
];

// Type inconnu dans l'adresse : on montre tout
export const journalType = (value: string | null) =>
    JOURNAL_TYPES.find((type) => type.value === value) ?? JOURNAL_TYPES[0];
