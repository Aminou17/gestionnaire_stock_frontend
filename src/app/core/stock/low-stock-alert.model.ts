import { Unit } from "../../shared/quantity/quantity";

export interface LowStockAlert {
    id: number;
    name: string;
    // Pièce par défaut ; mètre, kg ou litre pour un produit mesuré
    unit?: Unit;
    // Miniature du produit, null sans photo
    image?: string | null;
    theoretical_stock: number;
    min_stock: number;
    sold_last_30_days: number;
    // null quand le produit ne s'est pas vendu depuis 30 jours
    days_left: number | null;
    category_id: number | null;
    category_name: string | null;
    supplier_id: number | null;
    supplier_name: string | null;
    supplier_contact: string | null;
    supplier_phone: string | null;
    // Dernière entrée de stock du produit, null s'il n'en a jamais eu
    last_entry_at: string | null;
    last_entry_quantity: number | null;
    status: "OUT_OF_STOCK" | "LOW";
    // De quoi tenir un mois de ventes, au moins le double du seuil ; par achats entiers (rouleaux de 25 m)
    suggested_quantity: number;
    // Quantité d'un achat (rouleau de 25 m), 1 pour une pièce
    purchase_size?: number;
}

export interface SnoozedAlert {
    id: number;
    name: string;
    // Pièce par défaut ; mètre, kg ou litre pour un produit mesuré
    unit?: Unit;
    theoretical_stock: number;
    // Date de reprise de l'alerte
    snoozed_until: string;
}

export type SnoozeDays = 7 | 30 | 90;

export type RotationSpeed = "FAST" | "NORMAL" | "SLOW" | "DORMANT";

export interface ProductRotation {
    id: number;
    name: string;
    // Pièce par défaut ; mètre, kg ou litre pour un produit mesuré
    unit?: Unit;
    // Miniature du produit, null sans photo
    image?: string | null;
    category_name: string | null;
    theoretical_stock: number;
    sold_last_30_days: number;
    // null quand le produit ne s'est pas vendu depuis 30 jours
    days_left: number | null;
    speed: RotationSpeed;
    last_sale_at: string | null;
    // Jours depuis la dernière vente, ou depuis la création si le produit ne s'est jamais vendu
    idle_days: number | null;
    // En stock et sans vente depuis 60 jours
    to_clear: boolean;
}
