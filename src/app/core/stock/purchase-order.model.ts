export type PurchaseOrderStatus = "PENDING" | "PARTIAL" | "RECEIVED" | "CANCELLED";

export type PurchaseCostKind = "TRANSPORT" | "CUSTOMS" | "HANDLING" | "OTHER";

// Les montants sont absents pour un employé (il ne voit ni prix ni frais)
export interface PurchaseOrderSummary {
    id: number;
    status: PurchaseOrderStatus;
    note: string | null;
    created_at: string;
    closed_at: string | null;
    supplier_id: number | null;
    supplier_name: string | null;
    user_name: string | null;
    products_count: number;
    ordered_value?: number;
    fees_total?: number;
}

export interface PurchaseOrderPage {
    data: PurchaseOrderSummary[];
    total: number;
}

export interface PurchaseOrderItem {
    id: number;
    product_id: number;
    product_name: string;
    unit: string;
    image: string | null;
    quantity: number;
    received_quantity: number;
    unit_price?: number;
    received_value?: number;
    fees_allocated?: number;
    cost_price?: number;
}

export interface PurchaseOrderCost {
    id: number;
    kind: PurchaseCostKind;
    amount: number;
    paid_from_cash: boolean;
    created_at: string;
    user_name: string | null;
}

export interface PurchaseOrder extends Omit<PurchaseOrderSummary, "products_count"> {
    items: PurchaseOrderItem[];
    costs: PurchaseOrderCost[];
}

export interface NewPurchaseOrder {
    supplierId: number | null;
    note: string | null;
    items: { productId: number; quantity: number; unitPrice: number }[];
}

export interface NewPurchaseCost {
    kind: PurchaseCostKind;
    amount: number;
    paidFromCash: boolean;
    // Payé par la caisse mais le tiroir ne suffit pas : le reste vient de la poche du propriétaire
    coverShortfall?: boolean;
}

export interface PurchaseReception {
    // Une ligne par produit ; 0 = rien reçu. unitPrice est ignoré pour un employé
    lines: { productId: number; quantity: number; unitPrice?: number }[];
    // true : le reste ne viendra pas, la commande est terminée
    finish: boolean;
}

export interface PurchaseOrderFilters {
    status: PurchaseOrderStatus | null;
    from?: string | null;
    page: number;
    limit: number;
}

export const STATUS_LABELS: Record<PurchaseOrderStatus, string> = {
    PENDING: "En attente",
    PARTIAL: "Reçue en partie",
    RECEIVED: "Reçue",
    CANCELLED: "Annulée",
};

export const STATUS_BADGES: Record<PurchaseOrderStatus, string> = {
    PENDING: "badge-warning",
    PARTIAL: "badge-primary",
    RECEIVED: "badge-success",
    CANCELLED: "badge-neutral",
};

export const COST_LABELS: Record<PurchaseCostKind, string> = {
    TRANSPORT: "Transport",
    CUSTOMS: "Douane",
    HANDLING: "Manutention",
    OTHER: "Autre",
};
