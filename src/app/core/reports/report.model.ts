// Bilan du commerce renvoyé par GET /reports/balance (réservé à l'admin)

export interface StockCategory {
    categoryId: number;
    categoryName: string;
    products: number;
    units: number;
    purchaseValue: number;
    saleValue: number;
}

export interface ExpenseByCategory {
    category: string;
    count: number;
    total: number;
}

export interface Balance {
    stock: {
        date: string;
        products: number;
        units: number;
        purchaseValue: number;
        saleValue: number;
        potentialProfit: number;
        categories: StockCategory[];
    };
    period: { from: string; to: string };
    sales: {
        count: number;
        grossRevenue?: number;
        refunds?: number;
        refundList?: {
            id: number; saleId: number; saleNumber: number; date: string; product: string | null;
            quantity: number | null; amount: number; itemCost: number | null;
            restocked: boolean | null; source: "CASH" | "OWNER" | "UNKNOWN";
        }[];
        revenue: number; credit: number; cost: number; grossProfit: number;
    };
    expenses: { total: number; count: number; categories: ExpenseByCategory[] };
    losses: { count: number; units: number; value: number };
    // Argent dans toutes les caisses aujourd'hui, une par personne (absent d'un bilan gardé hors ligne avant)
    drawers?: { count: number; total: number };
    netProfit: number;
}

export interface BalanceQuery {
    date: string;
    from: string;
    to: string;
}
