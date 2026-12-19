export type CashMovementType = "SALE" | "DEPOSIT" | "EXPENSE" | "WITHDRAWAL";

// Seuls ces trois types peuvent être saisis à la main
export type ManualMovementType = Exclude<CashMovementType, "SALE">;

export interface CashMovement {
    id: number;
    type: CashMovementType;
    amount: number;
    user_id: number;
    user_name: string | null;
    // Prénom de l'auteur, null quand le commerce n'a qu'un compte
    user_short_name?: string | null;
    // "sale" pour une vente, "SALE_CANCELLATION" pour un remboursement, autre valeur pour une saisie manuelle
    reference_type: string | null;
    reference_id: number | null;
    // Numéro de la vente dans le commerce pour une vente ou un remboursement
    sale_number?: number | null;
    // Motif choisi dans la liste (voir cash-reasons.ts), null pour une vente ou un remboursement
    reason_category: string | null;
    // Précision écrite, obligatoire seulement pour le motif Autre
    reason: string | null;
    // Faux pour une dépense payée de la poche du propriétaire : elle ne touche pas le tiroir
    from_drawer?: boolean;
    payment_method?: "CASH" | "MOBILE_MONEY";
    created_at: string;
}

// OPEN : en cours ; CLOSED : comptée ; UNCOUNTED : d'un jour passé, jamais comptée
export type CashStatus = "OPEN" | "CLOSED" | "UNCOUNTED";

export interface CashSummary {
    id: number;
    status: CashStatus;
    // null pour le gérant tant que la caisse n'est pas comptée (clôture à l'aveugle)
    openingAmount: number | null;
    balance: number | null;
    openedAt: string;
    openedByName: string | null;
    closedAt: string | null;
    // Renseignés une fois la caisse comptée
    actualAmount: number | null;
    difference: number | null;
    // Comptée puis rouverte par une vente : le dernier comptage reste visible
    lastCountedAmount?: number | null;
    lastCountedAt?: string | null;
    lastCountedDifference?: number | null;
    // Ventes et argent bougé depuis ce comptage
    movesSinceCount?: number;
}

// Jours passés jamais comptés : un seul rappel, compter la caisse indiquée règle tous les jours oubliés.
// La caisse à compter est celle du jour si elle est ouverte (sessionDate vide), sinon la dernière oubliée.
export interface UncountedSession {
    id: number;
    sessionDate: string | null;
    openedAt: string;
    openedBy: number;
    openedByName: string | null;
    // Montant attendu ; null pour le gérant à l'aveugle
    balance: number | null;
    // Nombre de caisses non comptées
    count: number;
    // Premier jour oublié (YYYY-MM-DD) et nombre de jours depuis
    since: string;
    days: number;
}

export interface CashSession {
    id: number;
    // YYYY-MM-DD
    session_date: string;
    status: CashStatus;
    // null pour le gérant tant que la caisse n'est pas comptée (clôture à l'aveugle)
    opening_amount: number | null;
    // Solde attendu : vide pour le gérant à l'aveugle, et tant que la caisse est ouverte
    theoretical_amount: number | null;
    actual_amount: number | null;
    // Ventes Mobile Money depuis le dernier comptage (affichage, jamais comptées dans le tiroir)
    mobile_money_total?: number;
    difference: number | null;
    opened_at: string;
    closed_at: string | null;
    opened_by: number;
    opened_by_name: string | null;
    closed_by_name: string | null;
    // Raison facultative donnée au comptage
    closing_note: string | null;
    closed_by: number | null;
    // Présent quand le serveur a masqué les montants (clôture à l'aveugle)
    blind?: boolean;
    // Réponse du comptage : écart sans raison, elle est demandée juste après (comptage à l'aveugle)
    reasonRequired?: boolean;
    // Réponse du comptage : argent remis au propriétaire, le reste est gardé pour demain
    handedOver?: number;
    // Réponse du comptage : nombre de jours oubliés réglés par ce comptage
    settled?: number;
    // Jour oublié réglé par le comptage d'un jour suivant (YYYY-MM-DD)
    counted_with_date?: string | null;
    // Historique : ce qui devrait être dans le tiroir d'une caisse du jour pas encore comptée
    current_amount?: number | null;
}

export interface CashSessionDetail extends CashSession {
    movements: CashMovement[];
    mobile_money_sales?: CashMovement[];
}

export interface CashSessionPage {
    data: CashSession[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
}

// Partie caisse de /dashboard/summary
export interface CashToday {
    // Mobile Money reçu aujourd'hui, toujours hors du tiroir
    mobileMoneyTotal: number;
    cash: CashSummary | null;
    uncountedSession: UncountedSession | null;
    expectedOpening: number | null;
    blindClose: boolean;
    cashRules?: CashRules;
}

// Règles du comptage (réglages de la caisse)
export interface CashRules {
    // Fond gardé dans le tiroir le soir, le reste est remis au propriétaire ; null : tout reste
    drawerFloat: number | null;
}

export interface CashMovementRow extends CashMovement {
    session_id: number | null;
    // Dépense : un reçu en photo est joint, ou elle a été annulée
    has_receipt?: boolean;
    cancelled?: boolean;
}

export interface CashMovementFilters {
    type: CashMovementType | null;
    // YYYY-MM-DD, bornes incluses
    from: string | null;
    to: string | null;
    category: string | null;
    // Mot cherché dans la description ou chez la personne
    search?: string | null;
    userId?: number | null;
    userRole?: "manager" | null;
    page: number;
    limit: number;
}

export interface ExpenseFilters {
    from: string | null;
    to: string | null;
    category?: string | null;
    search?: string | null;
    userId?: number | null;
    userRole?: "manager" | null;
}

export interface CashMovementPage {
    data: CashMovementRow[];
    summary: { totalIn: number; totalOut: number };
    pagination: { page: number; limit: number; total: number; totalPages: number };
}

// GET /cash_movements/expenses/summary
export interface ExpenseSummary {
    total: number;
    count: number;
    categories: { category: string; count: number; total: number }[];
}

// GET /cash_movements/:id
export interface CashMovementDetail extends CashMovementRow {
    user_name: string | null;
    // Photo du reçu (image en base64), seulement sur la fiche
    receipt: string | null;
    // Jour de la caisse qui a payé la dépense (YYYY-MM-DD)
    session_date?: string | null;
}

// Une caisse de GET /cash_sessions/day : une ligne par personne
export interface DayCashSession {
    id: number;
    sessionDate: string;
    status: CashStatus;
    openedBy: number;
    openedByName: string | null;
    closedByName: string | null;
    closedAt: string | null;
    openingAmount: number;
    // Ventes en espèces, argent pris par le propriétaire
    sold: number;
    taken: number;
    // Attendu dans le tiroir ; compté et écart une fois la caisse comptée
    expected: number;
    actualAmount: number | null;
    difference: number | null;
    closingNote: string | null;
    // La personne a gardé un fond pour demain : le ramassage n'y touche pas
    keptForTomorrow: boolean;
}

// Caisse des derniers jours jamais comptée : la plus récente de la personne, et leur nombre
export interface LateCashSession {
    id: number;
    sessionDate: string;
    openedBy: number;
    openedByName: string | null;
    expected: number | null;
    count: number;
    // Jours depuis le plus ancien jour non compté de cette personne
    days?: number;
}

export interface CashDay {
    date: string;
    sessions: DayCashSession[];
    late?: LateCashSession[];
    totals: { sold: number; taken: number; expected: number; difference: number };
}

// POST /cash_sessions/collect : l'argent ramassé dans les caisses comptées
export interface CashCollect {
    count: number;
    total: number;
}
