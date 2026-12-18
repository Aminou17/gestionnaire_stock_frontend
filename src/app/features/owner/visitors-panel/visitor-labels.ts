import { VisitEvent, Visitor, VisitorReach } from "./visitor.model";

// Pages du site public, avec le nom que le propriétaire comprend tout de suite
const PAGES: Record<string, string> = {
    "/": "Accueil",
    "/register": "Créer son commerce",
    "/login": "Connexion",
    "/forgot-password": "Mot de passe oublié",
    "/reset-password": "Nouveau mot de passe",
    "/verify-email": "Code de confirmation",
    "/partenaires": "Partenariat",
    "/referrer/signup": "Inscription partenaire",
    "/referrer/login": "Connexion partenaire",
    "/terms": "Conditions d'utilisation",
    "/privacy": "Confidentialité",
    "/contact": "Contact",
    "/help": "Aide",
};

export const pageLabel = (path: string | null) => (path ? (PAGES[path] ?? path) : "Page inconnue");

// L'étape la plus avancée, en un mot et une couleur
export const REACH: Record<VisitorReach, { label: string; tone: string }> = {
    shop: { label: "Commerce créé", tone: "success" },
    login: { label: "S'est connecté", tone: "primary" },
    signup: { label: "Inscription commencée", tone: "warning" },
    partner: { label: "Partenaire inscrit", tone: "violet" },
    demo: { label: "A essayé la démo", tone: "violet" },
    visit: { label: "Visite", tone: "neutral" },
};

// Une ligne du parcours : les étapes ressortent, les pages restent discrètes
export const eventLabel = (event: VisitEvent) => {
    switch (event.kind) {
        case "demo":
            return { label: "A lancé la démonstration", tone: "violet" };
        case "shop_created":
            return { label: "A créé son commerce", tone: "success" };
        case "login":
            return { label: "S'est connecté", tone: "primary" };
        case "partner_signup":
            return { label: "S'est inscrit comme partenaire", tone: "violet" };
        default:
            return {
                label: pageLabel(event.path),
                tone: event.path === "/register" ? "warning" : "neutral",
            };
    }
};

const regionNames = new Intl.DisplayNames(["fr"], { type: "region" });

export const countryLabel = (iso: string | null) => {
    if (!iso) return null;
    try {
        return regionNames.of(iso) ?? iso;
    } catch {
        return iso;
    }
};

// "Ouagadougou, Burkina Faso" ; la région quand la ville manque
export const placeLabel = (visitor: Pick<Visitor, "city" | "region" | "country">) => {
    const parts = [visitor.city ?? visitor.region, countryLabel(visitor.country)].filter(Boolean);
    return parts.length > 0 ? parts.join(", ") : "Lieu inconnu";
};

// "à l'instant", "il y a 5 min", "il y a 3 h", puis la date
export const agoLabel = (iso: string, now = Date.now()) => {
    const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
    if (minutes < 1) return "à l'instant";
    if (minutes < 60) return `il y a ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `il y a ${hours} h`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "hier";
    if (days < 7) return `il y a ${days} jours`;
    return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
};

// Pourcentage arrondi, sans décimale ; rien quand il n'y a personne
export const rate = (part: number, whole: number) =>
    whole > 0 ? `${Math.round((part / whole) * 100)} %` : null;
