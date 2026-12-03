import { Unit } from "../../shared/quantity/quantity";

export interface StockEntry {
    id: number;
    product_id: number;
    product_name: string;
    // Pièce par défaut ; mètre, kg ou litre pour un produit mesuré
    unit?: Unit;
    // Miniature en data URL, null sans photo
    image?: string | null;
    // null pour un achat sans fournisseur (au marché)
    supplier_id: number | null;
    supplier_name: string | null;
    user_id: number;
    user_name: string | null;
    quantity: number;
    date_creation: string;
}

// Totaux de la période et des filtres choisis
export interface StockEntryCounters {
    entries: number;
    units: number;
    products: number;
    suppliers: number;
}

export interface StockEntryPage {
    data: StockEntry[];
    total: number;
    counters: StockEntryCounters;
}

export interface StockEntryFilters {
    // YYYY-MM-DD, bornes incluses
    from: string | null;
    to: string | null;
    supplierId: number | null;
    page: number;
    limit: number;
}

export interface StockEntryInput {
    productId: number;
    supplierId: number | null;
    quantity: number;
}
