import { ComponentFixture, TestBed } from "@angular/core/testing";
import { ActivatedRoute, convertToParamMap, provideRouter } from "@angular/router";
import { of } from "rxjs";

import { Landing } from "./landing";
import { AuthService } from "../../core/auth/auth.service";
import { DemoService } from "../../core/demo/demo.service";

describe("Landing", () => {
    let fixture: ComponentFixture<Landing>;

    async function render(free = true, priceFrom: number | null = null) {
        await TestBed.configureTestingModule({
            imports: [Landing],
            providers: [
                provideRouter([]),
                {
                    provide: AuthService,
                    useValue: { getOffer: () => of({ free, priceFrom: free ? null : priceFrom }) },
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
        expect(hero.querySelector("h1")!.textContent).toContain("ce que vous gagnez.");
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

    it("should not promise it is free once subscriptions are on", async () => {
        const page = await render(false);

        expect(page.textContent).not.toMatch(/gratuit/i);
    });

    it("should give the price of one month once subscriptions are on", async () => {
        // L'API renvoie le prix d'un mois, pas l'année ramenée au mois
        const page = await render(false, 5000);
        const text = (page.textContent ?? "").replace(/\u00a0/g, " ");

        expect(text).toContain("À partir de 5 000 F par mois");
        expect(text).not.toMatch(/gratuit/i);
    });

    it("should keep a sign in link in the header", async () => {
        const page = await render();

        expect(hrefs(page, ".top-actions a")).toEqual(["/login", "/register"]);
    });

    it("should describe the application pictures for screen readers", async () => {
        const page = await render();
        const images = Array.from(
            page.querySelectorAll<HTMLImageElement>(".browser img, .phone img"),
        );

        expect(images.length).toBe(14);
        for (const image of images) expect(image.alt.length).toBeGreaterThan(20);
    });

    it("should show a computer and a phone in the hero", async () => {
        const page = await render();

        expect(page.querySelector(".hero .browser img")).not.toBeNull();
        expect(page.querySelector(".hero .phone img")).not.toBeNull();
    });

    it("should calculate the profit for the chosen product and quantity", async () => {
        const page = await render();
        const gain = () => page.querySelector(".gain strong")!.textContent!.replace(/\s/g, " ");

        expect(gain()).toBe("8 000 F");

        page.querySelectorAll<HTMLButtonElement>(".stepper button")[1].click();
        fixture.detectChanges();
        expect(gain()).toBe("8 800 F");

        page.querySelectorAll<HTMLButtonElement>(".pick")[1].click();
        fixture.detectChanges();
        expect(gain()).toBe("16 500 F");
    });

    it("should keep the example quantity between 1 and 99", async () => {
        const page = await render();
        const [less, more] = Array.from(
            page.querySelectorAll<HTMLButtonElement>(".stepper button"),
        );

        fixture.componentInstance.changeQuantity(-50);
        fixture.detectChanges();
        expect(page.querySelector(".stepper strong")!.textContent).toBe("1");
        expect(less.disabled).toBe(true);

        fixture.componentInstance.changeQuantity(500);
        fixture.detectChanges();
        expect(page.querySelector(".stepper strong")!.textContent).toBe("99");
        expect(more.disabled).toBe(true);
    });

    it("should show the same page on a computer and a phone, and switch with the tabs", async () => {
        const page = await render();
        const tabs = page.querySelectorAll<HTMLButtonElement>(".tour-tab");

        expect(tabs.length).toBe(5);
        tabs[3].click();
        fixture.detectChanges();

        expect(page.querySelectorAll(".stack-pc img.on").length).toBe(1);
        expect(page.querySelector(".stack-pc img.on")!.getAttribute("src")).toBe(
            "/landing/pc-clients.webp",
        );
        expect(page.querySelector(".stack-tel img.on")!.getAttribute("src")).toBe(
            "/landing/tel-clients.webp",
        );
        expect(tabs[3].getAttribute("aria-pressed")).toBe("true");
    });

    it("should explain that employees do not see profits or purchase prices", async () => {
        const page = await render();
        const rows = Array.from(page.querySelectorAll(".access tbody tr"));
        const employee = (label: string) =>
            rows
                .find((row) => row.textContent!.includes(label))!
                .querySelector("td:last-child")!
                .textContent!.trim();

        expect(employee("Vendre et encaisser")).toBe("Oui");
        expect(employee("Voir les bénéfices")).toBe("Non");
        expect(employee("Voir les prix d'achat")).toBe("Non");
    });

    it("should link to the legal pages in the footer", async () => {
        const page = await render();

        expect(hrefs(page, ".legal a")).toEqual(["/privacy", "/terms", "/contact"]);
    });

    it("should scroll to a section when its link is used", async () => {
        const page = await render();
        const target = page.querySelector<HTMLElement>("#benefice")!;
        const scroll = vi.fn();
        target.scrollIntoView = scroll;
        document.body.append(page);

        page.querySelector<HTMLButtonElement>(".top-nav button")!.click();

        expect(scroll).toHaveBeenCalled();
        page.remove();
    });

    it("should present the computer and the phone together in the strengths", async () => {
        const page = await render();

        expect(page.querySelectorAll(".fact").length).toBe(4);
        expect(page.querySelector(".fact")!.textContent).toContain("Ordinateur et téléphone");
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
