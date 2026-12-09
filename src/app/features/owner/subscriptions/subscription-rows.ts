import { PRODUCT_NAME } from "../../../core/brand";
import { DEFAULT_COUNTRY_CODE, toWhatsAppLink } from "../../../shared/phone";
import { OwnedShop } from "../owned-shop.model";
import { ShopStateInfo, shopStateOf } from "../shop-state";

// Les puces de l'onglet Abonnements ; "soon" : essai ou période payée qui finit dans les 7 jours
export type SubscriptionView =
    "all" | "soon" | "follow_up" | "paid" | "trial" | "free" | "suspended";

export interface SubscriptionRow {
    shop: OwnedShop;
    state: ShopStateInfo;
    // Lien WhatsApp avec un message de relance déjà écrit, pour une fin proche et un numéro connu
    whatsapp: string | null;
}

// Message adapté à la situation : fin d'essai, fin de période payée, ou accès terminé
export const reminderText = (shop: OwnedShop, state: ShopStateInfo) => {
    const hello = shop.admin_name ? `Bonjour ${shop.admin_name}` : "Bonjour";

    if (state.filter === "follow_up") {
        return `${hello}, l'accès de ${shop.name} à ${PRODUCT_NAME} est arrivé à son terme. Souhaitez-vous continuer ?`;
    }
    if (state.state === "paid") {
        // "jusqu'au 26 nov." finit déjà par un point : on n'en ajoute pas un second
        const until = (state.detail ?? "").replace(/\.$/, "");
        return `${hello}, l'abonnement ${PRODUCT_NAME} de ${shop.name} est payé ${until}. Souhaitez-vous le renouveler ?`;
    }
    return `${hello}, l'essai de ${PRODUCT_NAME} pour ${shop.name} se termine dans ${state.detail}. Souhaitez-vous continuer ?`;
};

const endOf = (shop: OwnedShop) =>
    (shop.access_ends_at ?? shop.trial_ends_at)
        ? new Date((shop.access_ends_at ?? shop.trial_ends_at)!).getTime()
        : Number.MAX_SAFE_INTEGER;

// Toutes les boutiques sauf les supprimées : celles à relancer d'abord, puis la fin la plus proche
export const subscriptionRows = (shops: OwnedShop[], now = Date.now()): SubscriptionRow[] =>
    shops
        .filter((shop) => !shop.deleted_at)
        .map((shop) => ({ shop, state: shopStateOf(shop, now) }))
        .sort(
            (a, b) =>
                Number(b.state.filter === "follow_up") - Number(a.state.filter === "follow_up") ||
                Number(a.state.state === "suspended") - Number(b.state.state === "suspended") ||
                endOf(a.shop) - endOf(b.shop),
        )
        .map(({ shop, state }) => ({
            shop,
            state,
            whatsapp:
                shop.phone && state.soon && state.state !== "suspended"
                    ? toWhatsAppLink(shop.phone, DEFAULT_COUNTRY_CODE, reminderText(shop, state))
                    : null,
        }));

// Une boutique peut être dans "Toutes", dans sa puce d'état, et dans "Échéance proche"
export const inView = (row: SubscriptionRow, view: SubscriptionView) => {
    if (view === "all") return true;
    if (view === "soon")
        return row.state.soon && (row.state.state === "trial" || row.state.state === "paid");
    return row.state.filter === view;
};
