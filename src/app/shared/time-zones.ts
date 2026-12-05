// Fuseaux horaires proposés dans les paramètres de la boutique, rangés par continent, l'Afrique d'abord
export interface TimeZoneOption {
    value: string;
    label: string;
}

export interface TimeZoneGroup {
    label: string;
    zones: TimeZoneOption[];
}

const REGIONS: [string, string][] = [
    ["Africa", "Afrique"],
    ["Europe", "Europe"],
    ["America", "Amériques"],
    ["Asia", "Asie"],
    ["Indian", "Océan Indien"],
    ["Atlantic", "Océan Atlantique"],
    ["Australia", "Océanie"],
    ["Pacific", "Océan Pacifique"],
];

export const DEFAULT_TIME_ZONE = "Africa/Ouagadougou";

// Fuseau de l'appareil, null s'il est inconnu
export const deviceTimeZone = (): string | null => {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
    } catch {
        return null;
    }
};

// « Africa/Porto-Novo » devient « Porto-Novo »
export const zoneCity = (zone: string) => zone.split("/").pop()!.replace(/_/g, " ");

// Décalage par rapport à l'heure universelle, ex. « UTC+1 »
export const zoneOffset = (zone: string, now = new Date()) => {
    try {
        const part = new Intl.DateTimeFormat("en-US", {
            timeZone: zone,
            timeZoneName: "shortOffset",
        })
            .formatToParts(now)
            .find((p) => p.type === "timeZoneName");
        const offset = (part?.value ?? "GMT").replace("GMT", "UTC");
        // Selon le navigateur, l'heure universelle s'écrit « GMT » ou « GMT+0 »
        return offset === "UTC" ? "UTC+0" : offset;
    } catch {
        return "";
    }
};

// Heure qu'il est dans ce fuseau, ex. « 14:05 »
export const zoneTime = (zone: string, now = new Date()) => {
    try {
        return new Intl.DateTimeFormat("fr-FR", {
            timeZone: zone,
            hour: "2-digit",
            minute: "2-digit",
        }).format(now);
    } catch {
        return "";
    }
};

const allZones = (): string[] => {
    const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
    return intl.supportedValuesOf?.("timeZone") ?? [DEFAULT_TIME_ZONE];
};

// extra : fuseau déjà enregistré, ajouté s'il manque à la liste de l'appareil
export const timeZoneGroups = (extra: string[] = []): TimeZoneGroup[] => {
    const zones = [...new Set([...allZones(), ...extra.filter(Boolean)])];

    return REGIONS.map(([key, label]) => ({
        label,
        zones: zones
            .filter((zone) => zone.startsWith(`${key}/`))
            .map((zone) => ({ value: zone, label: `${zoneCity(zone)} (${zoneOffset(zone)})` }))
            .sort((a, b) => a.label.localeCompare(b.label, "fr")),
    })).filter((group) => group.zones.length > 0);
};
