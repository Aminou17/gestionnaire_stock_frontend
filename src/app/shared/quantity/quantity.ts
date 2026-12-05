// Quantités et unités de vente : une seule règle pour tout le front, la même que l'API.
// Une pièce se compte en entiers ; un mètre, un kilo ou un litre accepte 3 décimales.

export type Unit = "PIECE" | "METER" | "KG" | "LITER";

export const UNITS: { value: Unit; label: string; short: string }[] = [
    { value: "PIECE", label: "Pièce", short: "" },
    { value: "METER", label: "Mètre", short: "m" },
    { value: "KG", label: "Kg", short: "kg" },
    { value: "LITER", label: "Litre", short: "L" },
];

export const MAX_QUANTITY = 1000000;

const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });

export const unitShort = (unit: Unit | null | undefined) =>
    UNITS.find((item) => item.value === unit)?.short ?? "";

export const isMeasured = (unit: Unit | null | undefined) => !!unit && unit !== "PIECE";

// Évite les restes de calcul en virgule flottante (0,1 + 0,2)
export const roundQuantity = (quantity: number) => Math.round(quantity * 1000) / 1000;

// Accepte 2,5 comme 2.5 ; null si le texte n'est pas un nombre simple
export const readQuantity = (text: string | number | null | undefined): number | null => {
    if (typeof text === "number") return Number.isFinite(text) ? text : null;
    const clean = String(text ?? "")
        .replace(/[\s  ]/g, "")
        .replace(",", ".");
    return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : null;
};

// Message d'erreur, ou null si la quantité est valable pour cette unité
export const quantityError = (quantity: number | null, unit: Unit = "PIECE", allowZero = false) => {
    if (quantity === null || quantity < 0 || (quantity === 0 && !allowZero))
        return "Quantité invalide.";
    if (quantity > MAX_QUANTITY) return "La quantité ne peut pas dépasser 1 000 000.";
    if (Math.abs(quantity * 1000 - Math.round(quantity * 1000)) > 1e-6) {
        return "3 chiffres après la virgule au maximum.";
    }
    if (unit === "PIECE" && !Number.isInteger(quantity)) return "Indiquez un nombre entier.";
    return null;
};

// 2,5 pour un champ : sans espace des milliers ni unité
export const plainQuantity = (quantity: number | null | undefined) =>
    quantity === null || quantity === undefined
        ? ""
        : String(roundQuantity(quantity)).replace(".", ",");

// 2,5 m, 1 250 kg, 3 (pièces sans unité)
export const formatQuantity = (quantity: number | null | undefined, unit?: Unit | null) => {
    const text = number.format(roundQuantity(Number(quantity ?? 0))).replace(/ /g, " ");
    const short = unitShort(unit);
    return short ? `${text} ${short}` : text;
};

// Prix par unité gardé avec 6 décimales : 10 000 F les 3 m = 3 333,333333 F le mètre
export const roundUnitPrice = (price: number) => Math.round(price * 1e6) / 1e6;

// Prix d'un format (3 m, un rouleau de 25 m) à partir du prix par unité, au franc
export const formatPrice = (unitPrice: number, size: number) => Math.round(unitPrice * size);

// Montant d'une ligne, arrondi au franc comme l'API : 5 m à 3 333,333333 F = 16 667 F
export const lineAmount = (quantity: number, unitPrice: number) => Math.round(quantity * unitPrice);

// Un produit mesuré compte pour 1 article : 2,5 m + 3 savons = 4 articles
export const articleCount = (quantity: number, unit?: Unit | null) =>
    isMeasured(unit) ? 1 : quantity;

const money = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const francs = (value: number) => `${money.format(value).replace(/ /g, " ")} F`;

// « 3 × 500 F » pour une pièce ; « 2,5 m à 10 000 F / 3 m » pour un produit mesuré
export const priceLine = (
    quantity: number,
    unitPrice: number,
    unit?: Unit | null,
    step?: number | null,
) => {
    if (!isMeasured(unit)) return `${quantity} × ${francs(unitPrice)}`;
    const size = Number(step ?? 1);
    const per = size === 1 ? unitShort(unit) : formatQuantity(size, unit);
    return `${formatQuantity(quantity, unit)} à ${francs(formatPrice(unitPrice, size))} / ${per}`;
};

// Prix d'un format : « 10 000 F / 3 m », « 50 000 F / 25 m » ; une pièce reste « 500 F »
export const formatPriceText = (unitPrice: number, unit?: Unit | null, size?: number | null) => {
    if (!isMeasured(unit)) return francs(Number(unitPrice));
    const step = Number(size ?? 1) || 1;
    const per = step === 1 ? unitShort(unit) : formatQuantity(step, unit);
    return `${francs(formatPrice(Number(unitPrice), step))} / ${per}`;
};
