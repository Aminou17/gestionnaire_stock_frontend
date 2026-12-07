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
    WITHDRAWAL: [
        { value: "BANK_DEPOSIT", label: "Déposé à la banque", mine: "Je le dépose à la banque" },
        { value: "SAFE", label: "Mis au coffre", mine: "Je le mets au coffre" },
        {
            value: "OWNER_WITHDRAWAL",
            label: "Pris par le propriétaire",
            mine: "Je le prends pour moi",
        },
        { value: "OTHER", label: "Autre" },
    ],
};

export const getReasonLabel = (type: string, category: string | null) =>
    CASH_REASONS[type as ManualMovementType]?.find((reason) => reason.value === category)?.label ??
    null;
