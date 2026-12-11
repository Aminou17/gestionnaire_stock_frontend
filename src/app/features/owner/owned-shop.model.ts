export type ShopStatus = "ACTIVE" | "SUSPENDED";

// Une boutique cliente vue par le propriétaire : son activité, jamais ses montants
export interface OwnedShop {
    id: number;
    name: string;
    status: ShopStatus;
    created_at: string;
    // Date de suppression : la boutique est effacée pour de bon 90 jours plus tard
    deleted_at: string | null;
    trial_ends_at: string | null;
    // Dernier jour payé inclus (AAAA-MM-JJ)
    paid_until: string | null;
    // Formule choisie par la boutique
    plan: "SOLO" | "BOUTIQUE";
    // Premier instant sans accès, calculé par l'API
    access_ends_at: string | null;
    admin_name: string | null;
    admin_email: string | null;
    phone: string | null;
    country: string | null;
    city: string | null;
    users_count: number;
    // Les vendeurs créés par l'administrateur, sans lui
    employees_count: number;
    employees: string[];
    sales_last_30_days: number;
    last_sale_at: string | null;
}

export interface NewShopInput {
    shopName: string;
    adminName: string;
    phone?: string;
    country?: string;
    city?: string;
    address?: string;
    email: string;
    password: string;
    // Absent : pas d'essai
    trialDays?: number;
}

export interface CreatedShop {
    id: number;
    name: string;
    status: ShopStatus;
    created_at: string;
    trial_ends_at: string | null;
    admin: { id: number; name: string; email: string; role: "admin" };
}

export interface ShopAccount {
    id: number;
    name: string;
    email: string;
    role: "admin" | "manager";
    is_active: boolean;
    last_login_at: string | null;
    created_at: string;
}

// La fiche d'une boutique : contact, comptes et activité, jamais les montants
export interface OwnedShopDetail {
    id: number;
    name: string;
    status: ShopStatus;
    created_at: string;
    deleted_at: string | null;
    trial_ends_at: string | null;
    paid_until: string | null;
    plan: "SOLO" | "BOUTIQUE";
    access_ends_at: string | null;
    phone: string | null;
    address: string | null;
    country: string | null;
    city: string | null;
    last_login_at: string | null;
    users: ShopAccount[];
}

export interface TemporaryPassword {
    user: { id: number; name: string; email: string };
    password: string;
}

// Marge d'une boutique sur une période : pour réfléchir à un tarif, jamais le détail des ventes
export interface ShopMargin {
    shop_id: number;
    name: string;
    sales_count: number;
    revenue: number;
    cost: number;
    margin: number;
    // Marge sur le chiffre d'affaires, en pourcentage ; null sans vente
    margin_rate: number | null;
}

export interface MarginReport {
    days: number;
    rows: ShopMargin[];
}

// Taille d'une boutique, ce que l'application lui apporte et la place qu'elle prend, sur une période.
// Seulement des totaux : jamais le détail d'une vente, d'un produit ou d'un client.
export interface ShopValue {
    shop_id: number;
    name: string;
    created_at: string;
    // Sur la période
    sales_count: number;
    revenue: number;
    margin: number;
    days_used: number;
    page_views: number;
    // Paiements de crédits reçus après la vente
    credit_collected: number;
    // Caisses comptées avec un écart, dans un sens ou dans l'autre
    cash_gaps_count: number;
    cash_gaps_amount: number;
    expenses_count: number;
    expenses_amount: number;
    // Aujourd'hui
    products_count: number;
    stock_value: number;
    low_stock_count: number;
    employees_count: number;
    customers_count: number;
    credit_outstanding: number;
    // Place prise dans la base, photos comprises
    data_bytes: number;
    photo_bytes: number;
}

export interface ValueReport {
    // Dates nulles : les N derniers jours
    from: string | null;
    to: string | null;
    days: number;
    // Ce que l'hébergement coûte par mois, saisi par le propriétaire (0 : pas encore indiqué)
    hosting_cost: number;
    rows: ShopValue[];
}

// Pages ouvertes dans une boutique un jour donné (AAAA-MM-JJ)
export interface UsageDay {
    shop_id: number;
    day: string;
    views: number;
    // La part ouverte par les vendeurs
    employee_views: number | null;
}

export interface UsageReport {
    days: number;
    rows: UsageDay[];
}

export interface UsagePage {
    page: string;
    views: number;
    employee_views: number | null;
}

export interface ShopUsage {
    days: number;
    daily: UsageDay[];
    pages: UsagePage[];
}

// Un accès que le propriétaire peut cocher pour une boutique (formule)
export interface ShopModule {
    key: string;
    group: string;
    label: string;
    description: string;
    enabled: boolean;
}

export interface ShopModules {
    // Ce que toute boutique a, quoi qu'il arrive
    core: string[];
    modules: ShopModule[];
}

// La page Abonnement est-elle ouverte aux boutiques ?
export interface SubscriptionsState {
    enabled: boolean;
    // Dernier changement ; null si jamais activés
    changedAt: string | null;
}

// Santé d'une boutique, calculée par l'API sur les 14 derniers jours
export type ShopHealthLevel = "green" | "orange" | "red" | "new";

// Une grande fonction de l'application et le nombre de jours où elle a servi (30 jours)
export interface FeatureUse {
    key: string;
    label: string;
    used: boolean;
    days: number;
}

// Seulement des comptes et des dates : jamais le détail des ventes, des produits ou des clients
export interface ShopHealth {
    shop_id: number;
    name: string;
    health: ShopHealthLevel;
    days_used_7: number;
    days_used_14: number;
    last_sale_at: string | null;
    features: FeatureUse[];
    // Jours (AAAA-MM-JJ) où au moins une page a été ouverte, sur 30 jours
    active_days: string[];
    startup: {
        installed: boolean;
        products: number;
        active_employees: number;
        first_sale_at: string | null;
    };
    // Appareil le plus utilisé ces 30 derniers jours, null si inconnu
    device: "phone" | "tablet" | "desktop" | null;
    pending: { sales: number; since: string | null; too_long: boolean };
}

// Chiffres clés de la plateforme sur une période, pour la page Statistiques.
// Les démonstrations et les boutiques supprimées ne comptent pas ; un paiement remboursé non plus.
export interface PlatformDay {
    // AAAA-MM-JJ
    day: string;
    revenue: number;
    signups: number;
}

export interface TopPayingShop {
    shop_id: number;
    name: string;
    amount: number;
    payments: number;
}

export interface PlatformOverview {
    from: string | null;
    to: string | null;
    days: number;
    revenue: number;
    // Même nombre de jours, juste avant la période
    previous_revenue: number;
    signups: number;
    previous_signups: number;
    // Boutiques qui ont payé pour la première fois pendant la période
    new_paying: number;
    // Essais finis pendant la période, et ceux de ces boutiques qui ont payé au moins une fois
    trials_ended: number;
    trials_converted: number;
    // Abonnements payés finis pendant la période sans être prolongés
    churned: number;
    daily: PlatformDay[];
    top_paying: TopPayingShop[];
}
