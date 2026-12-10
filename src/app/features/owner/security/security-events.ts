import type { IconName } from "../../../shared/icon/icons";
import { SecurityEvent } from "./security.model";

// Couleur d'une pastille : rouge = échec, orange = à surveiller, vert = protection, bleu = action courante
export type EventTone = "success" | "warning" | "danger" | "primary" | "violet" | "neutral";

// Libellés courts : ceux du journal des boutiques sont des phrases entières
export const EVENT_LABELS: Record<string, string> = {
    ACCESS_DENIED: "Accès refusé",
    AUTH_LOGIN_SUCCEEDED: "Connexion",
    AUTH_LOGIN_FAILED: "Connexion échouée",
    AUTH_EMAIL_VERIFIED: "E-mail confirmé",
    AUTH_LOGOUT_ALL: "Déconnexion partout",
    AUTH_LOGOUT_OTHERS: "Autres appareils déconnectés",
    ACCOUNT_UNLOCKED: "Compte débloqué",
    PASSWORD_CHANGED: "Mot de passe changé",
    PASSWORD_CHANGE_FAILED: "Changement refusé",
    PASSWORD_CONFIRM_FAILED: "Confirmation refusée",
    USER_PASSWORD_RESET: "Mot de passe réinitialisé",
    PASSWORD_RESET_REQUESTED: "Réinitialisation demandée",
    PASSWORD_RESET_COMPLETED: "Réinitialisation terminée",
    SHOP_ADMIN_RESET_LINK_SENT: "Lien envoyé à l'administrateur",
    SHOP_ADMIN_TEMP_PASSWORD_SET: "Mot de passe provisoire",
    TWO_FACTOR_ENABLED: "Double authentification activée",
    TWO_FACTOR_DISABLED: "Double authentification désactivée",
    TWO_FACTOR_FAILED: "Code incorrect",
    SHOP_CREATED: "Boutique créée",
    SHOP_REGISTERED: "Boutique inscrite",
    SHOP_SUSPENDED: "Boutique suspendue",
    SHOP_ACTIVATED: "Boutique réactivée",
    SHOP_DELETED: "Boutique supprimée",
    SHOP_RESTORED: "Boutique restaurée",
    SHOP_PURGED: "Boutique effacée",
    SHOP_TRIAL_CHANGED: "Essai modifié",
    SHOP_PAID_UNTIL_CHANGED: "Fin d'accès modifiée",
    SHOP_MODULES_CHANGED: "Accès modifiés",
    SHOP_REFERRER_CHANGED: "Partenaire changé",
    SUBSCRIPTIONS_ENABLED: "Paiements ouverts",
    SUBSCRIPTIONS_DISABLED: "Paiements coupés",
    PRICING_UPDATED: "Tarif modifié",
    SUBSCRIPTION_PAYMENT_RECORDED: "Paiement noté",
    SUBSCRIPTION_PAYMENT_REFUNDED: "Paiement remboursé",
    REFERRER_CREATED: "Partenaire ajouté",
    REFERRER_INVITE_SENT: "Invitation envoyée",
    REFERRER_SIGNED_UP: "Partenaire inscrit",
    REFERRER_SUSPENDED: "Partenaire suspendu",
    REFERRER_REACTIVATED: "Partenaire réactivé",
    REFERRER_RATE_CHANGED: "Taux modifié",
    REFERRER_PURGED: "Partenaire effacé",
    REFERRER_SIGNUP_OPENED: "Inscriptions ouvertes",
    REFERRER_SIGNUP_CLOSED: "Inscriptions fermées",
    REFERRER_SIGNUP_RATE_CHANGED: "Taux de départ modifié",
    REFERRAL_PAYOUTS_AUTO_ON: "Retraits automatiques",
    REFERRAL_PAYOUTS_AUTO_OFF: "Retraits à la main",
    REFERRAL_PAYOUT_SENT: "Retrait envoyé",
    REFERRAL_PAYOUT_PAID: "Retrait versé",
    REFERRAL_PAYOUT_REJECTED: "Retrait refusé",
    ANNOUNCEMENT_CREATED: "Message envoyé",
    ANNOUNCEMENT_UPDATED: "Message modifié",
    ANNOUNCEMENT_CANCELLED: "Message annulé",
    MAIL_SETTINGS_UPDATED: "E-mail d'envoi modifié",
    MAIL_SETTINGS_REMOVED: "E-mail d'envoi retiré",
    MAIL_TEST_SENT: "E-mail de test",
};

// Ce qui retire un accès ou baisse la protection : à surveiller
const WATCH = new Set([
    "SHOP_SUSPENDED",
    "SHOP_DELETED",
    "SHOP_PURGED",
    "REFERRER_SUSPENDED",
    "REFERRER_PURGED",
    "SUBSCRIPTIONS_DISABLED",
    "TWO_FACTOR_DISABLED",
    "PASSWORD_RESET_REQUESTED",
    "SHOP_ADMIN_TEMP_PASSWORD_SET",
    "AUTH_LOGOUT_ALL",
    "AUTH_LOGOUT_OTHERS",
]);

// Ce qui protège ou rétablit un accès
const GOOD = new Set([
    "AUTH_LOGIN_SUCCEEDED",
    "AUTH_EMAIL_VERIFIED",
    "TWO_FACTOR_ENABLED",
    "ACCOUNT_UNLOCKED",
    "PASSWORD_CHANGED",
    "PASSWORD_RESET_COMPLETED",
    "USER_PASSWORD_RESET",
]);

export const eventLabel = (action: string) => EVENT_LABELS[action] ?? "Autre événement";

export const eventTone = (event: Pick<SecurityEvent, "action" | "result">): EventTone => {
    // Un accès refusé est presque toujours un employé sur une page réservée : rien d'alarmant
    if (event.action === "ACCESS_DENIED") return "neutral";
    if (event.result === "FAILURE") return "danger";
    if (WATCH.has(event.action)) return "warning";
    if (GOOD.has(event.action)) return "success";
    return "primary";
};

export const eventIcon = (action: string): IconName => {
    if (action === "ACCESS_DENIED") return "ban";
    if (action.startsWith("AUTH_") || action === "ACCOUNT_UNLOCKED") return "user";
    if (
        action.startsWith("PASSWORD") ||
        action.includes("TWO_FACTOR") ||
        action.includes("_ADMIN_")
    ) {
        return "key";
    }
    if (action.startsWith("SHOP_")) return "store";
    if (action.startsWith("REFERR")) return "users";
    if (action.startsWith("SUBSCRIPTION") || action === "PRICING_UPDATED") return "wallet";
    if (action.startsWith("ANNOUNCEMENT")) return "megaphone";
    if (action.startsWith("MAIL_")) return "mail";
    return "shield";
};
