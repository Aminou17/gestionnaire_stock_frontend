// Parrainage : partenaires, paiements des boutiques, gains et retraits, vus par le propriétaire

export type ReferrerStatus = "ACTIVE" | "SUSPENDED";
// SENDING : parti chez le prestataire de paiement, on attend sa confirmation
export type PayoutStatus = "REQUESTED" | "SENDING" | "PAID" | "REJECTED";
export type PayoutMethod = "orange_money" | "moov_money";
export type EarningState = "PENDING" | "AVAILABLE" | "REQUESTED" | "PAID" | "CANCELLED";
export type ReferredShopState = "TRIAL" | "PAID" | "LATE" | "STOPPED";

export interface ReferrerBalance {
    pending: number;
    available: number;
    requested: number;
    paid: number;
}

export interface Referrer {
    id: number;
    code: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    payoutMethod: PayoutMethod | null;
    payoutPhone: string | null;
    payoutPhoneChangedAt: string | null;
    commissionRate: number;
    status: ReferrerStatus;
    rulesAcceptedAt: string | null;
    rulesVersion: string | null;
    lastLoginAt: string | null;
    createdAt: string;
    hasPassword: boolean;
}

export interface ReferrerRow extends Referrer {
    shopsCount: number;
    balance: ReferrerBalance;
}

export interface ReferredShop {
    id: number;
    name: string;
    referredAt: string;
    state: ReferredShopState;
    lastPaymentAt: string | null;
    earned: number;
    // fiche du propriétaire seulement
    accessEndsAt?: string | null;
    paymentsCount?: number;
    paidTotal?: number;
}

export interface Earning {
    id: number;
    kind: "COMMISSION" | "CLAWBACK";
    shopName: string;
    baseAmount: number;
    rate: number;
    amount: number;
    state: EarningState;
    availableAt: string;
    createdAt: string;
    note: string | null;
}

export interface Payout {
    id: number;
    amount: number;
    method: PayoutMethod;
    phone: string;
    status: PayoutStatus;
    reference: string | null;
    rejectReason: string | null;
    requestedAt: string;
    processedAt: string | null;
    referrer?: { id: number; code: string; firstName: string; lastName: string };
    // propriétaire seulement : envoyé par le prestataire, dernier refus d'envoi
    online?: boolean;
    sendError?: string | null;
    sentAt?: string | null;
}

// Envoi des retraits par le prestataire de paiement : provider vide = versement à la main seulement
export interface PayoutSettings {
    provider: string | null;
    auto: boolean;
    balances: { country: string; currency: string; available: number; frozen: boolean }[] | null;
}

export interface ReferrerSignupSettings {
    open: boolean;
    rate: number;
    changedAt: string | null;
}

export interface ReferrerAccount {
    failedLogins: number;
    lockedUntil: string | null;
    passwordChangedAt: string | null;
}

export interface ReferrerStats {
    shops: number;
    shopsPaid: number;
    shopsTrial: number;
    shopsLate: number;
    shopsStopped: number;
    payments: number;
    paid: number;
}

export interface ReferrerHistoryEvent {
    id: number;
    action: string;
    details: Record<string, unknown> | null;
    createdAt: string;
}

export interface ReferrerDetail {
    referrer: Referrer;
    link: string;
    account: ReferrerAccount;
    stats: ReferrerStats;
    balance: ReferrerBalance;
    shops: ReferredShop[];
    earnings: Earning[];
    payouts: Payout[];
    history: ReferrerHistoryEvent[];
}

export interface NewReferrerInput {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    commissionRate: number;
}

export interface CreatedReferrer {
    referrer: Referrer;
    link: string;
    inviteSent: boolean;
}

// Paiement d'abonnement d'une boutique (champs tels que l'API les renvoie)
export interface ShopPayment {
    id: number;
    shop_id: number;
    amount: number;
    // Formule payée ; null pour les paiements d'avant les formules
    plan: "SOLO" | "BOUTIQUE" | null;
    paid_until: string | null;
    source: "manual" | "saaspay";
    external_ref: string | null;
    note: string | null;
    refunded_at: string | null;
    refund_reason: string | null;
    created_at: string;
    referrer_id: number | null;
    commission_amount: number | null;
    commission_cancelled_at: string | null;
}

// Un paiement dans la liste de tous les paiements
export interface PaymentRow {
    id: number;
    shop_id: number;
    shop_name: string;
    amount: number;
    // Formule payée ; null pour les paiements d'avant les formules
    plan: "SOLO" | "BOUTIQUE" | null;
    paid_until: string | null;
    source: "manual" | "saaspay";
    external_ref: string | null;
    note: string | null;
    refunded_at: string | null;
    refund_reason: string | null;
    created_at: string;
    // Durée achetée en ligne ; null pour un paiement noté à la main
    months: number | null;
    // false : la boutique a été effacée, son nom reste dans l'historique
    shop_exists: boolean;
}

export interface PaymentsQuery {
    page: number;
    pageSize: number;
    source: "saaspay" | "manual" | null;
    state: "paid" | "refunded" | null;
    search: string;
}

export interface PaymentsPage {
    rows: PaymentRow[];
    total: number;
    page: number;
    pageSize: number;
    // Encaissé ce mois et le mois dernier, remboursements déduits
    revenue: { this_month: number; last_month: number };
}

export interface NewPaymentInput {
    amount: number;
    // Formule payée : la boutique passe dans cette formule
    plan: "SOLO" | "BOUTIQUE";
    paidUntil: string | null;
    reference: string | null;
    note: string | null;
}

export interface ShopReferrer {
    shopId: number;
    referredAt: string | null;
    referrer: {
        id: number;
        code: string;
        firstName: string;
        lastName: string;
        status: ReferrerStatus;
    } | null;
}

export const PAYOUT_METHOD_LABELS: Record<PayoutMethod, string> = {
    orange_money: "Orange Money",
    moov_money: "Moov Money",
};

// États affichés en badge, chez le propriétaire comme dans l'espace partenaire
export const SHOP_STATES: Record<ReferredShopState, { label: string; tone: string }> = {
    TRIAL: { label: "En essai", tone: "primary" },
    PAID: { label: "Payée", tone: "success" },
    LATE: { label: "En retard", tone: "warning" },
    STOPPED: { label: "Arrêtée", tone: "neutral" },
};

export const EARNING_STATES: Record<EarningState, { label: string; tone: string }> = {
    PENDING: { label: "En attente", tone: "warning" },
    AVAILABLE: { label: "Disponible", tone: "primary" },
    REQUESTED: { label: "Demandé", tone: "violet" },
    PAID: { label: "Versé", tone: "success" },
    CANCELLED: { label: "Annulé", tone: "neutral" },
};

export const fullName = (person: { firstName: string; lastName: string }) =>
    `${person.firstName} ${person.lastName}`.trim();
