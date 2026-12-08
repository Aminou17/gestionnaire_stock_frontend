import { formatDate } from "@angular/common";

// Fuseau de la boutique connectée ; null : celui de l'appareil (propriétaire, avant le chargement)
let shopZone: string | null = null;

export const setShopTimeZone = (zone: string | null) => {
    shopZone = zone;
};

export const shopTimeZone = () => shopZone;

// « 2026-12-05 » : un jour sans heure, il ne change pas de fuseau
const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;

// Décalage du fuseau à cet instant, au format d'Angular, ex. « +0100 »
export const zoneOffsetAt = (zone: string, instant: Date): string | undefined => {
    try {
        const parts = new Intl.DateTimeFormat("en-US", {
            timeZone: zone,
            hourCycle: "h23",
            year: "numeric",
            month: "numeric",
            day: "numeric",
            hour: "numeric",
            minute: "numeric",
        }).formatToParts(instant);
        const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
        const wall = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"));
        // wall n'a pas de secondes : on compare à la minute de l'instant, sinon 07:17:43 deviendrait 07:16
        const minuteStart = Math.floor(instant.getTime() / 60000) * 60000;
        const minutes = Math.round((wall - minuteStart) / 60000);
        const sign = minutes < 0 ? "-" : "+";
        const abs = Math.abs(minutes);
        const hh = String(Math.floor(abs / 60)).padStart(2, "0");
        const mm = String(abs % 60).padStart(2, "0");
        return `${sign}${hh}${mm}`;
    } catch {
        return undefined;
    }
};

// formatDate d'Angular, mais à l'heure de la boutique
export const shopFormatDate = (
    value: string | number | Date,
    format: string,
    locale: string,
    zone: string | null = shopZone,
): string => {
    if (!zone || (typeof value === "string" && DAY_ONLY.test(value))) {
        return formatDate(value, format, locale);
    }
    const instant = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(instant.getTime())) return formatDate(value, format, locale);
    return formatDate(instant, format, locale, zoneOffsetAt(zone, instant));
};

// Format Intl en français, à l'heure de la boutique
export const shopIntl = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: shopZone ?? undefined });
