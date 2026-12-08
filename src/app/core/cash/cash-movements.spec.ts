import { CashMovement } from "./cash.model";
import { getMovementLabel, getMovementReason, isIncome, summarizeMovements } from "./cash-movements";

const movement = (overrides: Partial<CashMovement>): CashMovement => ({
    id: 1,
    type: "SALE",
    amount: 1000,
    user_id: 1,
    user_name: "Adam K.",
    reference_type: null,
    reference_id: null,
    reason: null,
    reason_category: null,
    created_at: "2026-11-10T09:00:00",
    ...overrides,
});

describe("cash movements", () => {
    it("should label sales, refunds and manual movements", () => {
        expect(
            getMovementLabel(
                movement({ reference_type: "sale", reference_id: 12, sale_number: 112 }),
            ),
        ).toBe("Vente #112");
        expect(
            getMovementLabel(
                movement({
                    type: "WITHDRAWAL",
                    reference_type: "SALE_CANCELLATION",
                    reference_id: 12,
                    sale_number: 112,
                }),
            ),
        ).toBe("Remboursement de la vente #112");
        expect(getMovementLabel(movement({ type: "DEPOSIT" }))).toBe("Argent mis");
        expect(getMovementLabel(movement({ type: "EXPENSE" }))).toBe("Dépense");
        expect(getMovementLabel(movement({ type: "WITHDRAWAL" }))).toBe("Argent pris");
    });

    it("should count sales and deposits as money coming in", () => {
        expect(isIncome(movement({ type: "SALE" }))).toBe(true);
        expect(isIncome(movement({ type: "DEPOSIT" }))).toBe(true);
        expect(isIncome(movement({ type: "EXPENSE" }))).toBe(false);
        expect(isIncome(movement({ type: "WITHDRAWAL" }))).toBe(false);
    });

    it("should keep refunds apart from the other withdrawals", () => {
        const summary = summarizeMovements([
            movement({ id: 1, type: "SALE", amount: 5000 }),
            movement({ id: 2, type: "DEPOSIT", amount: 2000 }),
            movement({ id: 3, type: "EXPENSE", amount: 500 }),
            movement({ id: 4, type: "WITHDRAWAL", amount: 1000 }),
            movement({
                id: 5,
                type: "WITHDRAWAL",
                amount: 3000,
                reference_type: "SALE_CANCELLATION",
            }),
            movement({ id: 6, type: "WITHDRAWAL", amount: 50000, reference_type: "purchase_cost" }),
        ]);

        // Les frais de commande ont leur ligne : ce n'est pas de l'argent pris
        expect(summary).toEqual({
            sales: 5000,
            deposits: 2000,
            expenses: 500,
            orderCosts: 50000,
            withdrawals: 1000,
            refunds: 3000,
        });
    });

    it("should leave an expense paid from the owner's pocket out of the drawer", () => {
        const pocket = movement({ id: 4, type: "EXPENSE", amount: 110000, from_drawer: false, reason_category: "SALARY" });
        const summary = summarizeMovements([
            movement({ id: 1, type: "EXPENSE", amount: 500 }),
            pocket,
            movement({ id: 5, type: "DEPOSIT", amount: 110000, reference_type: "EXPENSE_CANCELLATION", from_drawer: false }),
        ]);

        expect(summary.expenses).toBe(500);
        expect(getMovementLabel(pocket)).toBe("Dépense de ma poche");
        expect(getMovementReason(pocket)).toMatch(/^Salaire/);
    });

    it("should count the money of an expense cancelled from another day as money put in", () => {
        const summary = summarizeMovements([
            movement({ id: 1, type: "SALE", amount: 5000 }),
            movement({ id: 2, type: "EXPENSE", amount: 500 }),
            movement({ id: 3, type: "DEPOSIT", amount: 500, reference_type: "EXPENSE_CANCELLATION", reference_id: 2 }),
            // dépense d'un jour passé, annulée aujourd'hui : l'argent revient dans cette caisse
            movement({ id: 4, type: "DEPOSIT", amount: 2000, reference_type: "EXPENSE_CANCELLATION", reference_id: 99 }),
        ]);

        expect(summary.expenses).toBe(0);
        expect(summary.deposits).toBe(2000);
    });
});
