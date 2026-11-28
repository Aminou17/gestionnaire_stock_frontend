import { TestBed } from "@angular/core/testing";
import { signal } from "@angular/core";

import { DemoBanner } from "./demo-banner";
import { Access, AuthService } from "../../core/auth/auth.service";

describe("DemoBanner", () => {
    const access = signal<Access | null>(null);
    const leaveDemo = vi.fn();

    async function render(value: Access | null) {
        access.set(value);
        leaveDemo.mockClear();

        await TestBed.configureTestingModule({
            imports: [DemoBanner],
            providers: [
                {
                    provide: AuthService,
                    useValue: { access, isDemo: () => !!access()?.demo, leaveDemo },
                },
            ],
        }).compileComponents();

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

    it("should leave the demo to create a real shop", async () => {
        const page = await render(demo(10));
        const button = page.querySelector(".create") as HTMLButtonElement;

        expect(button.textContent).toContain("Créer ma boutique");
        button.click();

        expect(leaveDemo).toHaveBeenCalled();
    });
});
