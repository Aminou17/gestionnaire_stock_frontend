import { HttpErrorResponse } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from "@angular/router";
import { of, throwError } from "rxjs";

import { ReferrerAuthService } from "../referrer-auth.service";
import { ReferrerSignupStatus } from "../referrer-signup-status.service";
import { ReferrerLogin } from "./referrer-login";

describe("ReferrerLogin", () => {
    const render = async (login: ReturnType<typeof vi.fn>, params: Record<string, string> = {}) => {
        const resendVerification = vi.fn(() => of({ message: "ok" }));

        await TestBed.configureTestingModule({
            imports: [ReferrerLogin],
            providers: [
                provideRouter([]),
                { provide: ReferrerAuthService, useValue: { login, resendVerification } },
                { provide: ReferrerSignupStatus, useValue: { open: () => true } },
                {
                    provide: ActivatedRoute,
                    useValue: { snapshot: { queryParamMap: convertToParamMap(params) } },
                },
            ],
        }).compileComponents();

        vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);
        const fixture = TestBed.createComponent(ReferrerLogin);
        fixture.detectChanges();
        return { fixture, el: fixture.nativeElement as HTMLElement, resendVerification };
    };

    const submit = (el: HTMLElement) =>
        el.querySelector<HTMLButtonElement>("button[type=submit]")!.click();

    it("should fill the address coming from the verification page", async () => {
        const { fixture } = await render(vi.fn(), { email: "awa@example.com" });

        expect(fixture.componentInstance.form.controls.email.value).toBe("awa@example.com");
    });

    it("should explain an unverified address and offer to send the e-mail again", async () => {
        const login = vi.fn(() =>
            throwError(
                () =>
                    new HttpErrorResponse({
                        status: 403,
                        error: { message: "Vérifiez", code: "REFERRER_EMAIL_UNVERIFIED" },
                    }),
            ),
        );
        const { fixture, el, resendVerification } = await render(login);

        fixture.componentInstance.form.setValue({ email: "Awa@Example.com", password: "x" });
        submit(el);
        fixture.detectChanges();

        expect(el.querySelector(".verify-note")!.textContent).toContain("awa@example.com");
        expect(el.querySelector(".alert-error")).toBeNull();

        const resend = [...el.querySelectorAll("button")].find((b) =>
            b.textContent!.includes("Renvoyer l'e-mail"),
        )!;
        resend.click();
        fixture.detectChanges();

        expect(resendVerification).toHaveBeenCalledWith("awa@example.com");
        expect(el.textContent).toContain("E-mail renvoyé.");
    });

    it("should lead new partners to the Partnership page", async () => {
        const { el } = await render(vi.fn());

        expect(el.querySelector("a[href='/partenaires']")!.textContent).toContain(
            "Devenir partenaire",
        );
    });
});
