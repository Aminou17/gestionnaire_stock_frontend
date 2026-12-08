import { CashMovement } from "./cash.model";
import { getReasonLabel } from "./cash-reasons";

export const isRefund = (movement: CashMovement) =>
    ["SALE_CANCELLATION", "SALE_RETURN"].includes(movement.reference_type ?? "");

// Les ventes et les dépôts entrent dans le tiroir, le reste en sort
export const isIncome = (movement: CashMovement) =>
    movement.type === "SALE" || movement.type === "DEPOSIT";

// L'argent d'une dépense annulée revient dans le tiroir
export const isExpenseCancellation = (movement: CashMovement) =>
    movement.reference_type === "EXPENSE_CANCELLATION";

// Le groupe d'une ligne de la caisse : le même découpage que le résumé
export type MovementKind = "deposit" | "expense" | "order" | "withdrawal";

// Frais d'une commande fournisseur payés avec l'argent du tiroir
export const isOrderCost = (movement: CashMovement) => movement.reference_type === "purchase_cost";

export const getMovementKind = (movement: CashMovement): MovementKind | null => {
    if (movement.type === "DEPOSIT" && !isExpenseCancellation(movement)) return "deposit";
    if (movement.type === "EXPENSE") return "expense";
    if (isOrderCost(movement)) return "order";
    if (movement.type === "WITHDRAWAL") return "withdrawal";
    return null;
};

// Titre court de la ligne : le motif se lit dans le détail
export const getMovementLabel = (movement: CashMovement) => {
    if (isExpenseCancellation(movement)) return "Dépense annulée";
    if (movement.type === "SALE") return `Vente #${movement.sale_number}`;
    if (isRefund(movement)) return `Remboursement de la vente #${movement.sale_number}`;
    if (movement.reference_type === "purchase_cost") return "Frais de commande";
    if (movement.type === "EXPENSE") return isOffDrawer(movement) ? "Dépense de ma poche" : "Dépense";
    // Argent remis au propriétaire au comptage, ou ramassé par lui le soir
    if (movement.reference_type === "handover") return "Remis au propriétaire";
    if (movement.reference_type === "collect") return "Ramassé par le propriétaire";
    return movement.type === "DEPOSIT" ? "Argent mis" : "Argent pris";
};

// Motif choisi à la saisie ; le motif Autre n'apprend rien, la précision écrite suffit
export const getMovementReason = (movement: CashMovement) =>
    movement.reason_category && movement.reason_category !== "OTHER"
        ? getReasonLabel(movement.type, movement.reason_category)
        : null;

// Une dépense payée de ma poche (et son annulation) ne passe pas par le tiroir
export const isOffDrawer = (movement: CashMovement) => movement.from_drawer === false;

// Détail de ce qui a fait bouger la caisse depuis le fond de caisse
export const summarizeMovements = (movements: CashMovement[]) => {
    const total = (keep: (movement: CashMovement) => boolean) =>
        movements.filter((m) => !isOffDrawer(m) && keep(m)).reduce((sum, movement) => sum + movement.amount, 0);

    // Une dépense annulée dans la même caisse ne compte plus ; annulée plus tard dans une autre caisse,
    // son argent revient dans celle-ci et compte comme de l'argent mis
    const expenseIds = new Set(movements.filter((m) => m.type === "EXPENSE").map((m) => m.id));
    const cancelsHere = (m: CashMovement) => isExpenseCancellation(m) && expenseIds.has(m.reference_id ?? 0);

    return {
        sales: total((m) => m.type === "SALE"),
        deposits: total((m) => m.type === "DEPOSIT" && !cancelsHere(m)),
        refunds: total(isRefund),
        expenses: total((m) => m.type === "EXPENSE") - total(cancelsHere),
        orderCosts: total(isOrderCost),
        withdrawals: total((m) => m.type === "WITHDRAWAL" && !isRefund(m) && !isOrderCost(m)),
    };
};
