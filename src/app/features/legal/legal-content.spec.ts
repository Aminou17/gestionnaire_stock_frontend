import { PRIVACY_SECTIONS, PRIVACY_SUMMARY, PRIVACY_UPDATED } from "./privacy/privacy-content";
import { TERMS_SECTIONS, TERMS_SUMMARY, TERMS_UPDATED } from "./terms/terms-content";

describe("contenu légal", () => {
    it("a des ancres uniques et des sections non vides", () => {
        for (const sections of [PRIVACY_SECTIONS, TERMS_SECTIONS]) {
            const ids = sections.map((s) => s.id);

            expect(new Set(ids).size).toBe(ids.length);
            expect(sections.every((s) => s.title && s.body.length > 0)).toBe(true);
        }
    });

    it("indique la date de mise à jour", () => {
        expect(PRIVACY_UPDATED).toContain("10 décembre 2026");
        expect(TERMS_UPDATED).toContain("11 décembre 2026");
    });

    it("a un résumé court en tête", () => {
        expect(TERMS_SUMMARY.length).toBeGreaterThan(0);
        expect(PRIVACY_SUMMARY.length).toBeGreaterThan(0);
    });

    it("ne promet ni prix ni gratuité permanente et n'affiche aucune adresse e-mail", () => {
        const text = JSON.stringify([
            TERMS_SECTIONS,
            PRIVACY_SECTIONS,
            TERMS_SUMMARY,
            PRIVACY_SUMMARY,
        ]);

        expect(text).not.toMatch(/\d+ ?F\b|FCFA/);
        expect(text).not.toMatch(/gratuit pour toujours|toujours gratuit|gratuitement/i);
        expect(text).not.toMatch(/[\w.-]+@[\w-]+\.\w+/);
    });

    it("nomme l'éditeur et la loi burkinabè", () => {
        expect(JSON.stringify(TERMS_SECTIONS)).toContain("YABRE MOHAMED-HAMINOU");
        expect(JSON.stringify(PRIVACY_SECTIONS)).toContain("001-2021/AN");
    });
});
