import { Injectable, computed, inject, signal } from "@angular/core";

// Accès que le propriétaire peut retirer à une boutique (voir config/modules.js côté API)
export type ModuleKey =
    | "customers"
    | "expenses"
    | "report"
    | "inventories"
    | "purchases"
    | "orders"
    | "alerts_pro"
    | "team"
    | "audit"
    | "exports";

// Ce que la boutique lit quand une fonction n'est pas dans sa formule (mêmes noms que côté API)
export const MODULE_INFO: Record<ModuleKey, { label: string; description: string }> = {
    customers: {
        label: "Clients et crédits",
        description: "Suivre les clients, leurs achats et ce qu'ils doivent.",
    },
    expenses: {
        label: "Dépenses",
        description: "Noter les dépenses payées avec l'argent de la caisse.",
    },
    report: { label: "Bilan", description: "Bénéfice net, ventes et dépenses sur une période." },
    inventories: {
        label: "Inventaires",
        description: "Compter le stock réel et corriger les écarts.",
    },
    purchases: { label: "Achats", description: "Fournisseurs et entrées de stock." },
    orders: {
        label: "Commandes fournisseur",
        description:
            "Suivre une commande et ses frais jusqu'à la boutique, avec le prix de revient.",
    },
    alerts_pro: {
        label: "Vitesse de vente et bons de commande",
        description:
            "Vitesse de vente, bons de commande par fournisseur et e-mail d'alerte chaque matin.",
    },
    team: {
        label: "Employés",
        description: "Créer des comptes pour les vendeurs et gérer leurs accès.",
    },
    audit: { label: "Historique des actions", description: "Voir qui a fait quoi, et quand." },
    exports: {
        label: "Sauvegarde et export",
        description: "Télécharger ses produits, ses ventes et ses mouvements.",
    },
};

// Pages de l'application liées à un accès ; les plus précises d'abord
const ROUTE_MODULES: [string, ModuleKey][] = [
    ["/customers", "customers"],
    ["/expenses", "expenses"],
    ["/admin", "report"],
    ["/inventories", "inventories"],
    ["/suppliers", "purchases"],
    ["/purchase-orders", "orders"],
    ["/stock-entries", "purchases"],
    ["/alerts/rotation", "alerts_pro"],
    ["/alerts/supplier", "alerts_pro"],
    ["/settings/alert-email", "alerts_pro"],
    ["/users", "team"],
    ["/audit-logs", "audit"],
    ["/settings/export", "exports"],
];

// L'accès dont dépend une page, ou null si la page est toujours incluse
export const moduleOfPath = (path: string): ModuleKey | null => {
    const clean = path.split(/[?#]/)[0];
    return (
        ROUTE_MODULES.find(([prefix]) => clean === prefix || clean.startsWith(prefix + "/"))?.[1] ??
        null
    );
};

// Ce que la boutique connaît de son offre, rempli quand ses réglages arrivent (voir ShopSettingsService).
// Séparé du service des réglages pour que les écrans qui testent un accès n'aient rien à charger.
@Injectable({ providedIn: "root" })
export class ModuleStore {
    // Accès fermés à la boutique : retirés par le propriétaire ou hors de sa formule
    disabled = signal<string[]>([]);
    // Parmi eux, ceux que la formule Solo ferme : on propose alors la formule Boutique
    planModules = signal<string[]>([]);
    // La page Abonnement est ouverte
    subscriptions = signal(false);
    // Les réglages sont arrivés (ou ont échoué) : les gardes peuvent décider
    ready = signal(false);
    // Fonction que la personne vient d'essayer d'ouvrir sans l'avoir : le message d'abonnement s'affiche
    locked = signal<ModuleKey | null>(null);
}

// Ce que la boutique peut utiliser : tout, sauf ce que le propriétaire a retiré et ce que sa formule ferme
@Injectable({ providedIn: "root" })
export class ModuleAccess {
    private store = inject(ModuleStore);

    private disabled = computed(() => new Set<string>(this.store.disabled()));

    allows(key: ModuleKey) {
        return !this.disabled().has(key);
    }

    // La fonction à laquelle une page donne accès quand la boutique ne l'a pas, sinon null
    lockedKey(path: string | undefined): ModuleKey | null {
        if (!path) return null;
        const key = moduleOfPath(path.startsWith("/") ? path : `/settings/${path}`);
        return key !== null && !this.allows(key) ? key : null;
    }

    isLocked(path: string | undefined) {
        return this.lockedKey(path) !== null;
    }

    // Affiche le message « disponible avec l'abonnement » pour cette fonction
    showLocked(key: ModuleKey) {
        this.store.locked.set(key);
    }

    // Une page sans accès particulier est toujours permise ; avec une adresse relative des réglages
    // ("export"), on la complète
    allowsPath(path: string | undefined) {
        if (!path) return true;
        const full = path.startsWith("/") ? path : `/settings/${path}`;
        const key = moduleOfPath(full);
        return key === null || this.allows(key);
    }
}
