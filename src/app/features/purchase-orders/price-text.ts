// Prix saisis dans les commandes : écrits avec des espaces (15 000), lus sans

export function readPrice(text: string): number | null {
    const clean = text.trim().replace(/\s/g, "").replace(",", ".");
    if (clean === "") return null;
    const price = Number(clean);
    return Number.isFinite(price) && price >= 0 ? price : null;
}

export function showPrice(price: number): string {
    return price.toLocaleString("fr-FR", { maximumFractionDigits: 2 }).replace(/\s/g, " ");
}

// À la sortie du champ, un prix valide reprend ses espaces ; sinon on garde la saisie
export function tidyPrice(text: string): string {
    const price = readPrice(text);
    return price === null ? text : showPrice(price);
}
