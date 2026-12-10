export interface Pagination {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

export interface Page<T> {
    data: T[];
    pagination: Pagination;
}

export interface SecurityOverview {
    failedLogins24h: number;
    failedLogins7d: number;
    accessDenied7d: number;
    lockedAccounts: number;
    // Le plus grand nombre d'échecs sur un même compte en 24 heures
    topAccountFailures24h: number;
    topShops: { id: number; name: string; failed_logins: number; access_denied: number }[];
    daily: { day: string; failed_logins: number; access_denied: number }[];
    // Le compte connecté : double authentification et appareils encore ouverts
    account: { twoFactorEnabled: boolean; sessions: number; lastActiveAt: string | null };
}

// Connexion échouée : une ligne par tentative
export interface FailedLogin {
    id: number;
    email: string | null;
    ip_address: string | null;
    shop_id: number | null;
    shop_name: string | null;
    created_at: string;
    // Nom court de l'appareil ("Chrome · Android"), absent pour les événements anciens
    device: string | null;
    suspicious: boolean;
}

export interface LockedAccount {
    id: number;
    name: string;
    email: string;
    role: string;
    shop_name: string | null;
    failed_logins: number;
    locked_until: string;
}

// Un événement du journal. details ne contient que la page tentée, un nom de boutique ou une adresse visée.
export interface SecurityEvent {
    id: number;
    action: string;
    result: "SUCCESS" | "FAILURE";
    details: Record<string, unknown> | null;
    email: string | null;
    user_name: string | null;
    user_role: string | null;
    ip_address: string | null;
    device: string | null;
    shop_id: number | null;
    shop_name: string | null;
    created_at: string;
}

// Filtres communs aux listes ; les champs inutiles pour une liste sont ignorés
export interface SecurityFilters {
    shopId: number | null;
    email: string;
    ip: string;
    from: string | null;
    to: string | null;
}

export const NO_FILTERS: SecurityFilters = {
    shopId: null,
    email: "",
    ip: "",
    from: null,
    to: null,
};
