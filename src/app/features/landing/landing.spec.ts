import { ComponentFixture, TestBed } from "@angular/core/testing";
import { ActivatedRoute, convertToParamMap, provideRouter } from "@angular/router";
import { of } from "rxjs";

import { Landing } from "./landing";
import { AuthService } from "../../core/auth/auth.service";
import { DemoService } from "../../core/demo/demo.service";

describe("Landing", () => {
    let fixture: ComponentFixture<Landing>;

    async function render(free = true) {
        await TestBed.configureTestingModule({
            imports: [Landing],
            providers: [
                provideRouter([]),
                {
                    provide: AuthService,
                    useValue: { isFree: () => of(free) },
                },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(Landing);
        await fixture.whenStable();

        return fixture.nativeElement as HTMLElement;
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
        // Se connecter reste dans la barre du haut
        expect(page.querySelector(".top .link-login")!.getAttribute("href")).toBe("/login");
        expect(hero.querySelector("h1")!.textContent).toContain(
            "Fini le cahier. Gérez toute votre boutique facilement.",
        );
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

    it("should announce the software as free while subscriptions are off", async () => {
        const page = await render();

        expect(page.textContent).toContain("Totalement gratuit");
    });

    it("should show neither a price nor a free mention once subscriptions are on", async () => {
        const page = await render(false);

        expect(page.textContent).not.toMatch(/gratuit|par mois|abonnement/i);
        expect(page.querySelector(".hero .pill")).toBeNull();
    });

    it("should keep a sign in link in the header", async () => {
        const page = await render();

        expect(hrefs(page, ".top-actions a")).toEqual(["/login", "/register"]);
    });

    it("should list four features and three steps", async () => {
        const page = await render();

        expect(page.querySelectorAll(".reason").length).toBe(4);
        expect(page.querySelectorAll(".step").length).toBe(3);
    });

    it("should describe every picture of the product for screen readers", async () => {
        const page = await render();
        const images = Array.from(page.querySelectorAll<HTMLImageElement>("main img"));

        expect(images.length).toBeGreaterThan(0);
        for (const image of images) expect(image.alt.length).toBeGreaterThan(20);
    });

    it("should show the sale step by step on the phone and four pages on the computer", async () => {
        const page = await render();

        expect(page.querySelectorAll(".slides-tel img").length).toBe(4);
        expect(page.querySelectorAll(".slides-pc img").length).toBe(4);
    });

    it("should show every page with the computer then phone slideshow", async () => {
        const page = await render();

        // Crédits et aperçu
        expect(page.querySelectorAll("app-screen-show").length).toBe(2);
        expect(page.querySelector("#credits app-screen-show img")!.getAttribute("src")).toBe(
            "/landing/ecran-credits-ordi.webp",
        );
    });

    it("should change the page shown in the preview", async () => {
        const page = await render();
        const pages = page.querySelectorAll<HTMLButtonElement>(".page");

        expect(pages.length).toBe(9);
        pages[3].click();
        await fixture.whenStable();

        expect(page.querySelector("#apercu .computer img")!.getAttribute("src")).toBe(
            "/landing/ecran-caisse-ordi.webp",
        );
        expect(pages[3].getAttribute("aria-pressed")).toBe("true");
    });

    it("should show the employee, the main menu and the extra tools in the preview", async () => {
        const page = await render();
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

    it("should lead from the key features to the extra tools in the preview", async () => {
        const page = await render();
        const scroll = vi.fn();
        page.querySelector<HTMLElement>("#apercu")!.scrollIntoView = scroll;
        document.body.append(page);

        page.querySelector<HTMLButtonElement>("#raisons .more")!.click();
        await fixture.whenStable();

        expect(scroll).toHaveBeenCalled();
        expect(page.querySelector(".page.on")!.textContent).toContain("Plus d'outils");
        page.remove();
    });

    it("should link every menu entry to an existing section", async () => {
        const page = await render();
        const links = Array.from(page.querySelectorAll(".top-nav button"));

        expect(links.map((link) => link.textContent!.trim())).toEqual([
            "Fonctionnalités",
            "Crédits",
            "Aperçu",
            "Équipe",
        ]);
        for (const id of ["raisons", "credits", "apercu", "equipe"]) {
            expect(page.querySelector(`#${id}`)).not.toBeNull();
        }
    });

    it("should answer four questions and offer to contact us", async () => {
        const page = await render();

        expect(page.querySelectorAll(".question").length).toBe(4);
        for (const answer of Array.from(page.querySelectorAll(".question p"))) {
            expect(answer.textContent!.length).toBeGreaterThan(40);
        }
        expect(page.querySelector(".final .ask")!.getAttribute("href")).toBe("/contact");
    });

    it("should mark with a cross what the employee cannot see", async () => {
        const page = await render();
        const [admin, employee] = Array.from(page.querySelectorAll(".role"));
        const denied = Array.from(employee.querySelectorAll(".denied"));

        expect(admin.querySelector(".denied")).toBeNull();
        expect(denied.length).toBe(4);
        for (const item of denied) expect(item.textContent).toContain("Non visible");
        expect(denied[0].textContent).toContain("Les bénéfices");
        expect(employee.querySelector("li:not(.denied)")!.textContent).toContain(
            "Leurs propres ventes",
        );
    });

    it("should link to the legal pages in the footer", async () => {
        const page = await render();

        expect(hrefs(page, ".legal a")).toEqual(["/privacy", "/terms", "/contact"]);
    });

    it("should scroll to a section when its link is used", async () => {
        const page = await render();
        const target = page.querySelector<HTMLElement>("#raisons")!;
        const scroll = vi.fn();
        target.scrollIntoView = scroll;
        document.body.append(page);

        page.querySelector<HTMLButtonElement>(".top-nav button")!.click();

        expect(scroll).toHaveBeenCalled();
        page.remove();
    });

    it("should show four strengths under the hero", async () => {
        const page = await render();

        expect(page.querySelectorAll(".atout").length).toBe(4);
        expect(page.querySelector(".atout")!.textContent).toContain("Ordinateur et téléphone");
    });

    it("should not leave a stray character under the badge", async () => {
        const page = await render();
        const text = page.querySelector(".hero-text")!.textContent!;

        expect(text).not.toMatch(/gratuit\s*>/);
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
