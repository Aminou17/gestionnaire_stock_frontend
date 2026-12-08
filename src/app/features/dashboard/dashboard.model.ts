import { Unit } from "../../shared/quantity/quantity";

import { CashRules, CashSummary, UncountedSession } from "../../core/cash/cash.model";

export interface DashboardSummary {
    cash: CashSummary | null;
    uncountedSession: UncountedSession | null;
    // Fond de la caisse du jour tant qu'elle n'existe pas ; null pour le gérant à l'aveugle
    expectedOpening: number | null;
    blindClose: boolean;
    // Fond gardé pour demain (réglages de la caisse)
    cashRules?: CashRules;
    // null pour le manager
    stockValue: number | null;
    activeProducts: number | null;
    lowStockCount: number | null;
    // Bénéfice du jour et marge en %, admin seulement ; la marge est null sans vente
    todayProfit?: number | null;
    todayMargin?: number | null;
    // Admin : argent de toutes les caisses (dernière caisse de chaque personne) ; null pour le gérant
    drawers?: { count: number; total: number } | null;
    // Admin : caisses des autres personnes à regarder ; null pour le gérant
    teamCashToCheck?: { uncounted: number; noReason: number } | null;
    // Reste à encaisser sur toutes les ventes, admin seulement
    totalCredit?: { amount: number; count: number } | null;
}

export interface DailySales {
    date: string;
    salesTotal: number;
    salesCount: number;
    cancellationsTotal: number;
    cancellationsCount: number;
    netTotal: number;
}

export interface SalesComparison {
    todayTotal: number;
    // Hier, jusqu'à la même heure qu'à l'instant
    yesterdayUntilNowTotal: number;
}

export type ActivityType =
    "SALE" | "REFUND" | "STOCK_ENTRY" | "INVENTORY_ADJUSTMENT";

export interface Activity {
    type: ActivityType;
    referenceId: number;
    // Numéro de la vente dans la boutique, null hors vente
    saleNumber: number | null;
    occurredAt: string;
    amount: number | null;
    quantity: number | null;
    userName: string | null;
    productName: string | null;
    unit?: Unit | null;
    itemsCount: number | null;
}
