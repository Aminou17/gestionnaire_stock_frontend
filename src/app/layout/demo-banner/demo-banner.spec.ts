import { TestBed } from "@angular/core/testing";
import { CUSTOM_ELEMENTS_SCHEMA, signal } from "@angular/core";

import { DemoBanner } from "./demo-banner";
import { Access, AuthService } from "../../core/auth/auth.service";
import { DemoService } from "../../core/demo/demo.service";
import { Icon } from "../../shared/icon/icon";

describe("DemoBanner", () => {
    const access = signal<Access | null>(null);
    const keepOpen = signal(false);

    async function render(value: Access | null) {
        access.set(value);
        keepOpen.set(false);

        await TestBed.configureTestingModule({
            imports: [DemoBanner],
            providers: [
                { provide: AuthService, useValue: { access, isDemo: () => !!access()?.demo } },
                { provide: DemoService, useValue: { keepOpen } },
            ],
        })
            // La fenêtre a ses propres tests : ici on vérifie seulement qu'elle s'ouvre
            .overrideComponent(DemoBanner, {
                set: { imports: [Icon], schemas: [CUSTOM_ELEMENTS_SCHEMA] },
            })
            .compileComponents();

        const fixture = TestBed.createComponent(DemoBanner);
        fixture.detectChanges();
        return fixture.nativeElement as HTMLElement;
    }

    const demo = (hoursLeft: number): Access => ({
        state: "unlimited",
        endsAt: null,
        daysLeft: null,
        blocked: false,
        demo: true,
        demoEndsAt: new Date(Date.now() + hoursLeft * 3_600_000 - 60_000).toISOString(),
    });

    it("should stay hidden in a real shop", async () => {
        const page = await render({ state: "trial", endsAt: null, daysLeft: 20, blocked: false });

        expect(page.querySelector(".banner")).toBeNull();
    });

    it("should show the time left, without a close button", async () => {
        const page = await render(demo(24));
        const text = page.querySelector(".banner")!.textContent!.replace(/\s+/g, " ");

        expect(text).toContain("Démonstration");
        expect(text).toContain("effacée dans 23 h");
        expect(page.querySelector("[aria-label='Fermer']")).toBeNull();
    });

    it("should count in minutes during the last hour and turn orange", async () => {
        const page = await render(demo(0.5));

        expect(page.querySelector(".banner")!.textContent).toContain("min");
        expect(page.querySelector(".banner.urgent")).not.toBeNull();
    });

    it("should open the keep dialog", async () => {
        const page = await render(demo(10));

        (page.querySelector(".keep") as HTMLButtonElement).click();

        expect(keepOpen()).toBe(true);
    });
});
