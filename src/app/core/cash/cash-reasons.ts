import { ManualMovementType } from "./cash.model";

// Même liste que REASON_CATEGORIES côté backend (cashMovement.service.js)
// label : dans les listes et pour l'employé ; mine : la même chose dite par le propriétaire lui-même
export const CASH_REASONS: Record<
    ManualMovementType,
    { value: string; label: string; mine?: string }[]
> = {
    DEPOSIT: [
        { value: "CHANGE", label: "Monnaie pour rendre" },
        {
            value: "OWNER_CONTRIBUTION",
            label: "Argent du propriétaire",
            mine: "Mon argent, je l'ajoute au commerce",
        },
        { value: "OTHER", label: "Autre" },
    ],
    EXPENSE: [
        { value: "SUPPLIES", label: "Fournitures de la boutique" },
        { value: "TRANSPORT", label: "Transport" },
        { value: "FOOD", label: "Repas" },
        { value: "SALARY", label: "Salaire ou avance" },
        { value: "BILLS", label: "Factures (électricité, eau, téléphone)" },
        { value: "REPAIR", label: "Réparation et entretien" },
        { value: "OTHER", label: "Autre" },
    ],
    // Prendre l'argent, c'est toujours le propriétaire qui le prend : pas de motif à choisir
    WITHDRAWAL: [],
};

export const getReasonLabel = (type: string, category: string | null) =>
    CASH_REASONS[type as ManualMovementType]?.find((reason) => reason.value === category)?.label ??
    null;
