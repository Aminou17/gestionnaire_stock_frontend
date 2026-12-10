// Visiteurs du site public, tels que l'API les renvoie au propriétaire
export type VisitorStage = "all" | "signup" | "shop" | "demo" | "returning";

// Étape la plus avancée d'un visiteur
export type VisitorReach = "visit" | "demo" | "partner" | "signup" | "login" | "shop";

export type VisitKind = "page" | "demo" | "shop_created" | "login" | "partner_signup";

export interface Visitor {
    id: string;
    first_seen_at: string;
    last_seen_at: string;
    visits: number;
    page_views: number;
    country: string | null;
    region: string | null;
    city: string | null;
    device: "phone" | "tablet" | "desktop" | null;
    device_label: string | null;
    language: string | null;
    screen: string | null;
    source: string | null;
    utm_source: string | null;
    utm_medium: string | null;
    utm_campaign: string | null;
    landing_page: string | null;
    last_page: string | null;
    demo_at: string | null;
    signup_started_at: string | null;
    shop_created_at: string | null;
    login_at: string | null;
    partner_signup_at: string | null;
    shop_id: number | null;
    shop_name: string | null;
    stage: VisitorReach;
}

export interface VisitorTotals {
    visitors: number;
    new_visitors: number;
    returning: number;
    demos: number;
    signups_started: number;
    shops_created: number;
    page_views: number;
}

export interface VisitorList {
    rows: Visitor[];
    total: number;
    totals: VisitorTotals;
    page: number;
    pageSize: number;
}

export interface VisitEvent {
    kind: VisitKind;
    path: string | null;
    at: string;
}

export interface VisitorDetail extends Visitor {
    events: VisitEvent[];
}
