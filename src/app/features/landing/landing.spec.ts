import { ComponentFixture, TestBed } from "@angular/core/testing";
import { ActivatedRoute, convertToParamMap, provideRouter } from "@angular/router";
import { of } from "rxjs";

import { Landing } from "./landing";
import { DemoService } from "../../core/demo/demo.service";

describe("Landing", () => {
    let fixture: ComponentFixture<Landing>;

    async function render() {
        await TestBed.configureTestingModule({
            imports: [Landing],
            providers: [provideRouter([])],
        }).compileComponents();

        fixture = TestBed.createComponent(Landing);
        await fixture.whenStable();

        return fixture.nativeElement as HTMLElement;
    }

    async function openPreview(page: HTMLElement) {
        page.querySelector<HTMLButtonElement>(".menu-toggle")!.click();
        await fixture.whenStable();
        page.querySelector<HTMLButtonElement>(".site-menu button")!.click();
        await fixture.whenStable();
    }

    const hrefs = (page: HTMLElement, selector: string) =>
        Array.from(page.querySelectorAll(selector)).map((link) => link.getAttribute("href"));

    it("should offer both choices above the fold: create a shop and try without an account", async () => {
        const page = await render();
        const hero = page.querySelector(".hero")!;

        expect(hero.querySelector(".cta-main")!.getAttribute("href")).toBe("/register");
        expect(hero.querySelector("button.cta-second")!.textContent).toContain(
            "Essayer sans compte",
        );
        // Le menu du haut donne accès à la connexion
        page.querySelector<HTMLButtonElement>(".menu-toggle")!.click();
        await fixture.whenStable();
        expect(page.querySelector(".site-menu a[href='/login']")).not.toBeNull();
        expect(hero.querySelector("h1")!.textContent!.replace(/\s+/g, " ").trim()).toBe(
            "Fini les calculs à la main.",
        );
    });

    it("should have a single partner link, at the bottom, to the Partnership page", async () => {
        const page = await render();
        const links = [...page.querySelectorAll("a")].filter((a) =>
            /partenaire|referrer/i.test(`${a.textContent} ${a.getAttribute("href")}`),
        );

        expect(links.length).toBe(1);
        expect(links[0].closest("footer")).not.toBeNull();
        expect(links[0].getAttribute("href")).toBe("/partenaires");
        expect(links[0].textContent).toContain("Devenir partenaire");
    });

    it("should start the demo from the hero button, with the robot trap value", async () => {
        const start = vi.fn();
        TestBed.overrideProvider(DemoService, {
            useValue: { start, starting: () => false, error: () => null },
        });
        const page = await render();

        (page.querySelector(".hero button.cta-second") as HTMLButtonElement).click();

        expect(start).toHaveBeenCalledWith("");
    });

    it("should explain that the demo has ended after the 24 hours", async () => {
        TestBed.overrideProvider(ActivatedRoute, {
            useValue: { snapshot: { queryParamMap: convertToParamMap({ demo: "terminee" }) } },
        });
        const page = await render();

        expect(page.querySelector(".hero")!.textContent).toContain("Démonstration terminée");
    });

    it("should announce the free trial but show no price", async () => {
        const page = await render();

        expect(page.textContent).toContain("Essai gratuit de 30 jours");
        expect(page.textContent).not.toMatch(
            /totalement gratuit|toujours gratuit|par mois|\d\s?F\b/i,
        );
        expect(page.querySelector(".hero .pill")).toBeNull();
    });

    it("should open the main menu with clear navigation and account links", async () => {
        const page = await render();

        const toggle = page.querySelector<HTMLButtonElement>(".menu-toggle")!;
        expect(toggle.getAttribute("aria-expanded")).toBe("false");
        toggle.click();
        await fixture.whenStable();

        expect(toggle.getAttribute("aria-expanded")).toBe("true");
        expect(hrefs(page, ".site-menu a")).toEqual(["/login", "/register"]);
        expect(page.querySelector(".site-menu")!.textContent).toContain("Voir l’aperçu");
        expect(page.querySelector(".site-menu")!.textContent).toContain("Questions fréquentes");
    });

    it("should describe every picture of the product for screen readers", async () => {
        const page = await render();
        const images = Array.from(page.querySelectorAll<HTMLImageElement>("main img"));

        expect(images.length).toBeGreaterThan(0);
        for (const image of images) expect(image.alt.length).toBeGreaterThan(20);
    });

    it("should show the home overview on both devices instead of rotating screenshots", async () => {
        const page = await render();

        expect(page.querySelector(".browser img")?.getAttribute("src")).toBe(
            "/landing/ecran-accueil-ordi.webp",
        );
        expect(page.querySelector(".phone-hero img")?.getAttribute("src")).toBe(
            "/landing/ecran-accueil-tel.webp",
        );
    });

    it("should show clients and credits as one of the pages in the preview", async () => {
        const page = await render();
        await openPreview(page);

        expect(page.querySelectorAll("app-screen-show").length).toBe(1);
        const clients = Array.from(page.querySelectorAll<HTMLButtonElement>(".page")).find(
            (button) => button.textContent!.includes("Clients et crédits"),
        )!;
        clients.click();
        await fixture.whenStable();

        expect(page.querySelector("#apercu .computer img")!.getAttribute("src")).toBe(
            "/landing/ecran-credits-ordi.webp",
        );
        expect(page.querySelector("#customer-preview-title")!.textContent).toContain(
            "Clients et crédits",
        );
        expect(page.querySelector(".customer-preview .zoom")!.getAttribute("src")).toBe(
            "/landing/zoom-credit.webp",
        );
    });

    it("should change the page shown in the preview", async () => {
        const page = await render();
        await openPreview(page);
        const pages = page.querySelectorAll<HTMLButtonElement>(".page");

        expect(pages.length).toBe(10);
        pages[4].click();
        await fixture.whenStable();

        expect(page.querySelector("#apercu .computer img")!.getAttribute("src")).toBe(
            "/landing/ecran-caisse-ordi.webp",
        );
        expect(pages[4].getAttribute("aria-pressed")).toBe("true");
    });

    it("should show the employee, the main menu and the extra tools in the preview", async () => {
        const page = await render();
        await openPreview(page);
        const pages = Array.from(page.querySelectorAll<HTMLButtonElement>(".page"));
        const shown: (string | null)[] = [];

        for (const button of pages.slice(-3)) {
            button.click();
            await fixture.whenStable();
            shown.push(page.querySelector("#apercu .computer img")!.getAttribute("src"));
        }

        expect(shown).toEqual([
            "/landing/ecran-employe-ordi.webp",
            "/landing/ecran-menu-ordi.webp",
            "/landing/ecran-outils-ordi.webp",
        ]);
    });

    it("should keep the product preview hidden until it is selected from the menu", async () => {
        const page = await render();

        expect(page.querySelector("#apercu")).toBeNull();
        page.querySelector<HTMLButtonElement>(".menu-toggle")!.click();
        const links = Array.from(page.querySelectorAll(".site-menu button"));

        expect(links.map((link) => link.textContent!.trim())).toEqual([
            "Voir l’aperçu",
            "Questions fréquentes",
        ]);
        expect(page.querySelector("#questions")).not.toBeNull();
        links[0].click();
        await fixture.whenStable();
        expect(page.querySelector("#apercu")).not.toBeNull();
    });

    it("should answer four questions", async () => {
        const page = await render();

        expect(page.querySelectorAll(".question").length).toBe(4);
        for (const answer of Array.from(page.querySelectorAll(".question p"))) {
            expect(answer.textContent!.length).toBeGreaterThan(40);
        }
    });

    it("should link to the legal pages in the footer", async () => {
        const page = await render();

        expect(hrefs(page, ".legal a")).toEqual(["/privacy", "/terms", "/contact", "/partenaires"]);
    });

    it("should return to the simple home view from the product preview", async () => {
        const page = await render();
        await openPreview(page);
        page.querySelector<HTMLButtonElement>(".menu-toggle")!.click();
        await fixture.whenStable();
        page.querySelector<HTMLButtonElement>(".site-menu button")!.click();
        await fixture.whenStable();

        expect(page.querySelector("#apercu")).toBeNull();
        expect(page.querySelector(".hero")).not.toBeNull();
    });

    it("should show four strengths under the hero", async () => {
        const page = await render();

        expect(page.querySelectorAll(".atout").length).toBe(4);
        expect(page.querySelector(".atout")!.textContent).toContain("Ordinateur et téléphone");
    });

    it("should offer a fixed create button for phones, hidden at first", async () => {
        const page = await render();
        const button = page.querySelector(".sticky-cta")!;

        expect(button.getAttribute("href")).toBe("/register");
        expect(button.classList.contains("visible")).toBe(false);
    });

    it("should keep the content visible when the browser cannot observe scrolling", async () => {
        const original = window.IntersectionObserver;
        // @ts-expect-error simule un navigateur sans l'API
        delete window.IntersectionObserver;

        const page = await render();
        window.IntersectionObserver = original;

        expect(page.closest(".animated")).toBeNull();
        expect(page.querySelector(".reveal")).not.toBeNull();
    });
});
