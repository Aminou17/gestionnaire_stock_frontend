// L'état d'une boutique vu par le propriétaire, calculé au même endroit pour l'accueil, la liste et la fiche.
// Même règle que l'API : l'accès se termine à la plus tardive de la fin d'essai et du lendemain
// du dernier jour payé, puis la boutique garde 3 jours de grâce avant d'être coupée.
const DAY = 86_400_000;
const GRACE_DAYS = 3;

// En dessous, une fin d'essai ou d'abonnement passe dans "À suivre"
const SOON_DAYS = 7;

export type ShopState =
    "trial" | "paid" | "free" | "trial_ended" | "unpaid" | "suspended" | "deleted";

// Les couleurs reprennent les pastilles globales (badge-success, badge-primary...)
export type StateTone = "success" | "primary" | "warning" | "danger" | "neutral";

// Les filtres de la liste : l'essai terminé et l'impayé vont ensemble, il faut relancer
export type ShopFilter = "trial" | "paid" | "free" | "follow_up" | "suspended" | "deleted";

export interface ShopStateInfo {
    state: ShopState;
    filter: ShopFilter;
    // Pastille courte : "En essai", "Impayée"...
    label: string;
    // Précision affichée à côté : "12 jours", "jusqu'au 3 déc."
    detail: string | null;
    tone: StateTone;
    // Fin d'accès dans moins de 7 jours
    soon: boolean;
}

interface ShopDates {
    status: "ACTIVE" | "SUSPENDED";
    deleted_at: string | null;
    trial_ends_at: string | null;
    paid_until?: string | null;
    access_ends_at?: string | null;
}

const shortDate = (date: Date) =>
    date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

const info = (
    state: ShopState,
    filter: ShopFilter,
    label: string,
    tone: StateTone,
    detail: string | null = null,
    soon = false,
): ShopStateInfo => ({ state, filter, label, detail, tone, soon });

export const shopStateOf = (shop: ShopDates, now = Date.now()): ShopStateInfo => {
    if (shop.deleted_at) return info("deleted", "deleted", "Supprimée", "neutral");
    if (shop.status === "SUSPENDED") return info("suspended", "suspended", "Suspendue", "danger");

    // Ni essai ni date payée : la boutique travaille sans limite
    const endsAt = shop.access_ends_at ?? shop.trial_ends_at;
    if (!endsAt) return info("free", "free", "Accès libre", "success");

    const ends = new Date(endsAt).getTime();
    const left = ends - now;

    // Payé au-delà de la fin de l'essai : c'est la date payée qui compte
    const paid =
        !!shop.paid_until && (!shop.trial_ends_at || ends > new Date(shop.trial_ends_at).getTime());

    if (left > 0) {
        const days = Math.ceil(left / DAY);
        const soon = days <= SOON_DAYS;

        if (paid) {
            const lastDay = new Date(ends - 1000);
            return info("paid", "paid", "Payée", "success", `jusqu'au ${shortDate(lastDay)}`, soon);
        }
        return info("trial", "trial", "En essai", "primary", plural(days, "jour"), soon);
    }

    const state = paid ? "unpaid" : "trial_ended";
    const label = paid ? "Impayée" : "Essai terminé";
    const graceLeft = Math.ceil((ends + GRACE_DAYS * DAY - now) / DAY);

    // Pendant la grâce la boutique travaille encore : on dit quand elle sera coupée
    const detail =
        graceLeft > 0
            ? `coupée dans ${plural(graceLeft, "jour")}`
            : `depuis le ${shortDate(new Date(ends))}`;

    return info(state, "follow_up", label, "warning", detail, true);
};

// Texte complet de la pastille : "En essai · 12 jours"
export const stateText = (state: ShopStateInfo) =>
    state.detail ? `${state.label} · ${state.detail}` : state.label;
