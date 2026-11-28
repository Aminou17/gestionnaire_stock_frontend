import { OwnedShop } from "./owned-shop.model";

type Hint = (shop: OwnedShop) => string | null;

// Du plus parlant au plus sûr : la ville, l'administrateur, puis son e-mail
const HINTS: Hint[] = [(s) => s.city, (s) => s.admin_name, (s) => s.admin_email];

// Quand plusieurs boutiques portent le même nom, une précision pour les distinguer.
// Les boutiques au nom unique n'ont rien dans la table.
export const sameNameHints = (shops: OwnedShop[]) => {
    const groups = new Map<string, OwnedShop[]>();
    for (const shop of shops) {
        const key = shop.name.trim().toLowerCase();
        groups.set(key, [...(groups.get(key) ?? []), shop]);
    }

    const hints = new Map<number, string>();

    for (const group of groups.values()) {
        if (group.length < 2) continue;

        // La première précision remplie et différente pour chaque boutique du groupe
        const hint = HINTS.find((read) => {
            const values = group.map(read);
            return values.every(Boolean) && new Set(values).size === group.length;
        });

        for (const shop of group) {
            hints.set(shop.id, hint ? hint(shop)! : `Boutique n° ${shop.id}`);
        }
    }

    return hints;
};
