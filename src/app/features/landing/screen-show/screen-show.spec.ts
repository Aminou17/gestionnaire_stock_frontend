import { ComponentFixture, TestBed } from "@angular/core/testing";

import { ScreenShow } from "./screen-show";

describe("ScreenShow", () => {
    let fixture: ComponentFixture<ScreenShow>;
    let page: HTMLElement;

    beforeEach(async () => {
        // Jsdom ne connaît pas showModal
        HTMLDialogElement.prototype.showModal = function () {
            this.setAttribute("open", "");
        };

        fixture = TestBed.createComponent(ScreenShow);
        fixture.componentRef.setInput("name", "credits");
        fixture.componentRef.setInput("label", "Crédits clients");
        await fixture.whenStable();
        page = fixture.nativeElement;
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    const buttons = () => page.querySelectorAll<HTMLButtonElement>(".switch button");

    it("should show the computer first, one device at a time", () => {
        expect(page.querySelector(".computer")!.classList).toContain("on");
        expect(page.querySelector(".phone")!.classList).not.toContain("on");
        expect(page.querySelector(".computer img")!.getAttribute("src")).toBe(
            "/landing/ecran-credits-ordi.webp",
        );
    });

    it("should show the phone alone when the visitor chooses it", async () => {
        buttons()[1].click();
        await fixture.whenStable();

        expect(page.querySelector(".computer")!.classList).not.toContain("on");
        expect(page.querySelector(".phone")!.classList).toContain("on");
        expect(buttons()[1].getAttribute("aria-pressed")).toBe("true");
    });

    it("should go back to the computer when the page changes", async () => {
        buttons()[1].click();
        fixture.componentRef.setInput("name", "bilan");
        await fixture.whenStable();

        expect(page.querySelector(".computer")!.classList).toContain("on");
        expect(page.querySelector(".phone img")!.getAttribute("src")).toBe(
            "/landing/ecran-bilan-tel.webp",
        );
    });

    it("should enlarge the picture of the chosen device", async () => {
        buttons()[1].click();
        page.querySelector<HTMLButtonElement>(".enlarge")!.click();
        await fixture.whenStable();

        expect(page.querySelector("dialog")!.hasAttribute("open")).toBe(true);
        expect(page.querySelector(".zoom-scroll img")!.getAttribute("src")).toBe(
            "/landing/ecran-credits-tel.webp",
        );
    });

    it("should move on by itself while visible, then stop once the visitor chooses", async () => {
        let notify: (entries: { isIntersecting: boolean }[]) => void = () => undefined;
        vi.stubGlobal(
            "IntersectionObserver",
            class {
                constructor(callback: typeof notify) {
                    notify = callback;
                }
                observe() {}
                disconnect() {}
            },
        );
        const show = TestBed.createComponent(ScreenShow);
        show.componentRef.setInput("name", "caisse");
        show.componentRef.setInput("label", "Caisse");
        await show.whenStable();
        const host: HTMLElement = show.nativeElement;

        vi.useFakeTimers();
        notify([{ isIntersecting: true }]);
        vi.advanceTimersByTime(5000);
        show.detectChanges();
        expect(host.querySelector(".phone")!.classList).toContain("on");

        host.querySelector<HTMLButtonElement>(".switch button")!.click();
        vi.advanceTimersByTime(20000);
        show.detectChanges();
        expect(host.querySelector(".computer")!.classList).toContain("on");
    });

    it("should show the phone first on a small screen, then the computer", async () => {
        let notify: (entries: { isIntersecting: boolean }[]) => void = () => undefined;
        vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("max-width") }));
        vi.stubGlobal(
            "IntersectionObserver",
            class {
                constructor(callback: typeof notify) {
                    notify = callback;
                }
                observe() {}
                disconnect() {}
            },
        );
        const show = TestBed.createComponent(ScreenShow);
        show.componentRef.setInput("name", "caisse");
        show.componentRef.setInput("label", "Caisse");
        await show.whenStable();
        const host: HTMLElement = show.nativeElement;
        expect(host.querySelector(".phone")!.classList).toContain("on");

        vi.useFakeTimers();
        notify([{ isIntersecting: true }]);
        vi.advanceTimersByTime(5000);
        show.detectChanges();
        expect(host.querySelector(".computer")!.classList).toContain("on");
    });
});
