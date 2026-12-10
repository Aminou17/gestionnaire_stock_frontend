import { HttpErrorResponse } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import { ActivatedRoute, convertToParamMap, provideRouter } from "@angular/router";
import { of, throwError } from "rxjs";

import { ReferrerAuthService } from "../referrer-auth.service";
import { ReferrerVerifyEmail } from "./referrer-verify-email";

describe("ReferrerVerifyEmail", () => {
    const TOKEN = "a".repeat(64);

    const render = async (
        token: string,
        verifyEmail = vi.fn(() => of({ email: "awa@example.com" })),
    ) => {
        await TestBed.configureTestingModule({
            imports: [ReferrerVerifyEmail],
            providers: [
                provideRouter([]),
                { provide: ReferrerAuthService, useValue: { verifyEmail } },
                {
                    provide: ActivatedRoute,
                    useValue: { snapshot: { queryParamMap: convertToParamMap({ token }) } },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(ReferrerVerifyEmail);
        fixture.detectChanges();
        return { el: fixture.nativeElement as HTMLElement, verifyEmail };
    };

    it("should verify the address and lead to the login with the address filled", async () => {
        const { el, verifyEmail } = await render(TOKEN);

        expect(verifyEmail).toHaveBeenCalledWith(TOKEN);
        expect(el.textContent).toContain("Adresse vérifiée");
        expect(el.querySelector("a")!.getAttribute("href")).toBe(
            "/referrer/login?email=awa@example.com",
        );
    });

    it("should not call the server with a malformed link", async () => {
        const { el, verifyEmail } = await render("pas-un-jeton");

        expect(verifyEmail).not.toHaveBeenCalled();
        expect(el.textContent).toContain("Ce lien n'est plus valable");
    });

    it("should say the link is no longer valid when it was used or expired", async () => {
        const { el } = await render(
            TOKEN,
            vi.fn(() => throwError(() => new HttpErrorResponse({ status: 400 }))),
        );

        expect(el.textContent).toContain("Ce lien n'est plus valable");
    });

    it("should offer to try again when the server cannot be reached", async () => {
        const { el } = await render(
            TOKEN,
            vi.fn(() => throwError(() => new HttpErrorResponse({ status: 0 }))),
        );

        expect(el.textContent).toContain("Vérification impossible");
        expect(el.querySelector("button")!.textContent).toContain("Réessayer");
    });
});
