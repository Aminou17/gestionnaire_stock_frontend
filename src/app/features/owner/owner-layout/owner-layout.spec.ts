import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";

import { AuthService } from "../../../core/auth/auth.service";
import { OwnerLayout } from "./owner-layout";

describe("OwnerLayout", () => {
    it("should show the owner space with a way to sign out", async () => {
        const logoutAsked = signal(false);
        await TestBed.configureTestingModule({
            imports: [OwnerLayout],
            providers: [
                provideRouter([]),
                {
                    provide: AuthService,
                    useValue: { user: signal({ name: "Yabré" }), logoutAsked },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(OwnerLayout);
        await fixture.whenStable();
        const el = fixture.nativeElement as HTMLElement;

        expect(el.textContent).toContain("Administration");
        expect(el.textContent).toContain("Yabré");
        const settings = el.querySelector('a[href="/owner/settings"]');
        expect(settings?.textContent).toContain("Réglages");
        // Huit pages et le bouton "Plus", qui ne se montre que sur téléphone
        expect(el.querySelectorAll("a.nav-link").length).toBe(8);
        expect(el.querySelector("a[href='/owner/subscriptions']")?.textContent).toContain(
            "Abonnements",
        );
        expect(el.querySelector("button.more-btn")?.textContent).toContain("Plus");
        (el.querySelector(".foot-btn.logout") as HTMLButtonElement).click();
        // Un seul clic ouvre la confirmation, il ne déconnecte pas
        expect(logoutAsked()).toBe(true);
    });

    it("should put referrers, statistics, security, settings and sign out in the More sheet", async () => {
        const logoutAsked = signal(false);
        await TestBed.configureTestingModule({
            imports: [OwnerLayout],
            providers: [
                provideRouter([]),
                {
                    provide: AuthService,
                    useValue: { user: signal({ name: "Yabré" }), logoutAsked },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(OwnerLayout);
        await fixture.whenStable();
        const sheet = (fixture.nativeElement as HTMLElement).querySelector(".sheet")!;
        const labels = Array.from(sheet.querySelectorAll("a.sheet-item")).map((a) =>
            a.textContent?.trim(),
        );

        expect(labels).toEqual(["Partenaires", "Statistiques", "Sécurité", "Réglages"]);
        // Chaque entrée garde sa couleur, comme sur la page Réglages
        const tones = Array.from(sheet.querySelectorAll("a.sheet-item .tone-icon")).map((icon) =>
            icon.getAttribute("data-tone"),
        );
        expect(tones).toEqual(["violet", "primary", "success", "neutral"]);
        expect(sheet.textContent).toContain("Mode sombre");
        (sheet.querySelector(".sheet-item.danger") as HTMLButtonElement).click();
        expect(logoutAsked()).toBe(true);
    });
});
