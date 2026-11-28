import { IconName } from "../../shared/icon/icons";
import { ShopHealth, ShopHealthLevel } from "./owned-shop.model";
import { StateTone } from "./shop-state";

// Textes et couleurs de la santé d'une boutique. La règle elle-même est dans l'API (usage.service.js).
export const HEALTH_LABELS: Record<ShopHealthLevel, string> = {
    green: "Active",
    orange: "À surveiller",
    red: "Presque plus utilisée",
    new: "Nouvelle",
};

// Pour le résumé en pastilles : "3 actives", "2 à surveiller"
export const HEALTH_COUNT_LABELS: Record<ShopHealthLevel, [string, string]> = {
    green: ["active", "actives"],
    orange: ["à surveiller", "à surveiller"],
    red: ["presque plus utilisée", "presque plus utilisées"],
    new: ["nouvelle", "nouvelles"],
};

export const HEALTH_TONES: Record<ShopHealthLevel, StateTone> = {
    green: "success",
    orange: "warning",
    red: "danger",
    new: "neutral",
};

// Ordre du résumé : les plus inquiétantes d'abord, comme la liste
export const HEALTH_LEVELS: ShopHealthLevel[] = ["red", "orange", "green", "new"];

const DEVICES: Record<NonNullable<ShopHealth["device"]>, { label: string; icon: IconName }> = {
    phone: { label: "Téléphone", icon: "smartphone" },
    tablet: { label: "Tablette", icon: "tablet" },
    desktop: { label: "Ordinateur", icon: "monitor" },
};

export const deviceInfo = (device: ShopHealth["device"]) => (device ? DEVICES[device] : null);

// "Utilisée 12 jours sur 14", "Aucun jour d'utilisation sur 14"
export const usageSentence = (days: number, over = 14) => {
    if (days === 0) return `Aucun jour d'utilisation sur ${over}`;
    return `Utilisée ${days} jour${days > 1 ? "s" : ""} sur ${over}`;
};

// La raison d'une santé orange ou rouge, en quelques mots ; null si rien à ajouter
export const healthReason = (shop: ShopHealth, now = Date.now()) => {
    if (shop.health === "new") return "Inscrite depuis moins de 3 jours";
    if (shop.health === "green") return null;

    if (!shop.last_sale_at) return "Aucune vente encore";
    const days = Math.floor((now - new Date(shop.last_sale_at).getTime()) / 86_400_000);
    if (days > 3) return `Pas de vente depuis ${days} jours`;

    return null;
};

// Les 14 derniers jours, du plus ancien à aujourd'hui, et s'ils ont servi
export const lastDays = (activeDays: string[], count = 14, now = new Date()) => {
    const used = new Set(activeDays);

    return Array.from({ length: count }, (_, index) => {
        const date = new Date(now);
        date.setDate(now.getDate() - (count - 1 - index));
        const key = [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0"),
        ].join("-");

        return { day: key, used: used.has(key) };
    });
};
