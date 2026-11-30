import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";

import { AuthService } from "../../../core/auth/auth.service";
import { ShopSettingsService } from "../../../core/shop/shop-settings.service";
import { SupportService } from "../../../core/support/support.service";
import { Contact } from "./contact";

describe("Contact", () => {
    async function render(user: { role: string; name: string } | null = null, free = false) {
        await TestBed.configureTestingModule({
            imports: [Contact],
            providers: [
                provideRouter([]),
                {
                    provide: AuthService,
                    useValue: {
                        isLoggedIn: () => !!user,
                        user: () => user,
                        isFree: () => of(free),
                    },
                },
                { provide: ShopSettingsService, useValue: { shopName: () => "Chez Fatou" } },
                { provide: SupportService, useValue: { unread: () => 2, refreshUnread: () => {} } },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(Contact);
        fixture.detectChanges();
        return { fixture, el: fixture.nativeElement as HTMLElement };
    }

    it("sans session : mène au formulaire et à la connexion, sans montrer d'adresse", async () => {
        const { el } = await render();

        expect(el.querySelector(".way.main")?.getAttribute("href")).toBe("/help?from=contact");
        expect(el.querySelector('a[href="/login"].way')).not.toBeNull();
        expect(el.querySelector('a[href^="mailto:"]')).toBeNull();
        expect(el.textContent).not.toContain("@");
    });

    it("ne parle de gratuité que si les abonnements sont désactivés", async () => {
        const { el } = await render();

        expect(el.textContent).not.toContain("gratuit");
    });

    it("abonnements désactivés : annonce que c'est totalement gratuit", async () => {
        const { el } = await render(null, true);

        expect(el.textContent).toContain("est-il gratuit ?");
    });

    it("connecté : propose d'écrire au support dans l'application", async () => {
        const { el } = await render({ role: "admin", name: "Fatou Ouédraogo" });

        expect(el.querySelector('a[href="/support/new"]')).not.toBeNull();
        expect(el.textContent).toContain("2 nouvelles");
    });

    it("ne propose plus WhatsApp pour joindre le support", async () => {
        const { el } = await render();

        expect(el.querySelector('a[href*="wa.me"]')).toBeNull();
        expect(el.textContent!.match(/moins de 3 h/g)).toHaveLength(1);
    });

    it("ouvre une seule réponse à la fois", async () => {
        const { fixture, el } = await render();
        const buttons = () => el.querySelectorAll<HTMLButtonElement>(".item button");

        expect(el.querySelectorAll(".answer").length).toBe(0);

        buttons()[0].click();
        fixture.detectChanges();
        expect(el.querySelectorAll(".answer").length).toBe(1);

        buttons()[1].click();
        fixture.detectChanges();
        expect(el.querySelectorAll(".answer").length).toBe(1);
        expect(buttons()[1].getAttribute("aria-expanded")).toBe("true");

        buttons()[1].click();
        fixture.detectChanges();
        expect(el.querySelectorAll(".answer").length).toBe(0);
    });
});
