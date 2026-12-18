import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";

import { ReferrerSignupStatus } from "../referrer-signup-status.service";
import { Partnership } from "./partnership";

describe("Partnership", () => {
    const render = async (open: boolean | null, failed = false) => {
        await TestBed.configureTestingModule({
            imports: [Partnership],
            providers: [
                provideRouter([]),
                {
                    provide: ReferrerSignupStatus,
                    useValue: {
                        reload: vi.fn(),
                        state: () => open,
                        open: () => open === true,
                        failed: () => failed,
                        rate: signal(open === null || failed ? null : 30),
                        rules: signal(
                            open === null || failed
                                ? null
                                : { pendingDays: 7, minPayout: 5000, trialBonusDays: 7 },
                        ),
                    },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(Partnership);
        await fixture.whenStable();
        return fixture.nativeElement as HTMLElement;
    };

    it("should show the rate and the rules sent by the server", async () => {
        const page = await render(true);
        const text = page.textContent!.replace(/\s+/g, " ");

        expect(page.querySelector(".rate")!.textContent).toContain("30");
        expect(text).toContain("Votre commission est disponible dès que l'abonnement est payé");
        expect(text).toContain("5 000 F");
        expect(text).toContain("7 jours d'essai offerts");
    });

    it("should offer to sign up or to log in when signup is open", async () => {
        const page = await render(true);
        const final = page.querySelector(".final")!;

        expect(final.querySelector(".cta-main")!.getAttribute("href")).toBe("/referrer/signup");
        expect(final.querySelector(".cta-main")!.textContent).toContain("Devenir partenaire");
        expect(final.querySelector(".cta-second")!.getAttribute("href")).toBe("/referrer/login");
        expect(final.querySelector(".cta-second")!.textContent).toContain("J'ai déjà un compte");
    });

    it("should say soberly that signup is closed and keep the login button", async () => {
        const page = await render(false);
        const final = page.querySelector(".final")!;

        expect(final.textContent).toContain("Inscriptions fermées");
        expect(page.querySelector("a[href='/referrer/signup']")).toBeNull();
        expect(final.querySelector("a")!.getAttribute("href")).toBe("/referrer/login");
    });

    it("should offer to try again when the server cannot be reached", async () => {
        const page = await render(false, true);

        expect(page.querySelector(".retry")).not.toBeNull();
        // Rien ne dit fermé : on ne sait pas
        expect(page.textContent).not.toContain("Inscriptions fermées");
    });
});
