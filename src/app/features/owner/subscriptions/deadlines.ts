import { PRODUCT_NAME } from "../../../core/brand";
import { DEFAULT_COUNTRY_CODE, toWhatsAppLink } from "../../../shared/phone";
import { OwnedShop } from "../owned-shop.model";
import { ShopStateInfo, shopStateOf } from "../shop-state";

export interface Deadline {
    shop: OwnedShop;
    state: ShopStateInfo;
    // Lien WhatsApp avec un message de relance déjà écrit, quand la boutique a un numéro
    whatsapp: string | null;
}

// Les boutiques à relancer d'abord, puis celles dont la fin est la plus proche
const endOf = (shop: OwnedShop) =>
    new Date(shop.access_ends_at ?? shop.trial_ends_at ?? 0).getTime();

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

// Essai ou période payée qui finit dans les 7 jours, et boutiques à relancer.
// Les boutiques suspendues ou supprimées n'ont pas d'échéance.
export const upcomingDeadlines = (shops: OwnedShop[], now = Date.now()): Deadline[] =>
    shops
        .map((shop) => ({ shop, state: shopStateOf(shop, now) }))
        .filter(
            ({ state }) => state.soon && state.state !== "suspended" && state.state !== "deleted",
        )
        .sort(
            (a, b) =>
                Number(b.state.filter === "follow_up") - Number(a.state.filter === "follow_up") ||
                endOf(a.shop) - endOf(b.shop),
        )
        .map(({ shop, state }) => ({
            shop,
            state,
            whatsapp: shop.phone
                ? toWhatsAppLink(shop.phone, DEFAULT_COUNTRY_CODE, reminderText(shop, state))
                : null,
        }));
