import {
    articleCount,
    formatPrice,
    formatQuantity,
    lineAmount,
    priceLine,
    quantityError,
    readQuantity,
    roundUnitPrice,
} from "./quantity";

describe("quantity", () => {
    it("lit 2,5 comme 2.5 et refuse le reste", () => {
        expect(readQuantity("2,5")).toBe(2.5);
        expect(readQuantity(" 2.5 ")).toBe(2.5);
        expect(readQuantity("1e3")).toBeNull();
        expect(readQuantity("5 kg")).toBeNull();
    });

    it("refuse les décimales pour une pièce", () => {
        expect(quantityError(1.5, "PIECE")).not.toBeNull();
        expect(quantityError(1.5, "METER")).toBeNull();
        expect(quantityError(1.2345, "KG")).not.toBeNull();
        expect(quantityError(0, "METER", true)).toBeNull();
    });

    it("affiche l'unité", () => {
        expect(formatQuantity(2.5, "METER")).toBe("2,5 m");
        expect(formatQuantity(3, "PIECE")).toBe("3");
    });

    it("garde le prix exact du format", () => {
        const perMeter = roundUnitPrice(10000 / 3);
        expect(formatPrice(perMeter, 3)).toBe(10000);
        expect(lineAmount(5, perMeter)).toBe(16667);
        expect(lineAmount(2.5, perMeter)).toBe(8333);
        expect(formatPrice(roundUnitPrice(50000 / 25), 25)).toBe(50000);
    });

    it("compte un produit mesuré pour 1 article", () => {
        expect(articleCount(2.5, "METER") + articleCount(3, "PIECE")).toBe(4);
    });
});

describe("priceLine", () => {
    it("écrit la ligne d'un ticket", () => {
        expect(priceLine(3, 500, "PIECE")).toBe("3 × 500 F");
        expect(priceLine(2.5, roundUnitPrice(10000 / 3), "METER", 3)).toBe(
            "2,5 m à 10 000 F / 3 m",
        );
        expect(priceLine(2.5, 500, "KG", 1)).toBe("2,5 kg à 500 F / kg");
    });
});
