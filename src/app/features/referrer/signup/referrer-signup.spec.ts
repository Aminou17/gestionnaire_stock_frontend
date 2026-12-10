import { HttpErrorResponse } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of, throwError } from "rxjs";

import { ReferrerAuthService } from "../referrer-auth.service";
import { ReferrerSignupStatus } from "../referrer-signup-status.service";
import { ReferrerSignup } from "./referrer-signup";

describe("ReferrerSignup", () => {
    const filled = {
        firstName: " Awa ",
        lastName: "Ouédraogo",
        email: "Awa@Example.com",
        phone: "+22670123456",
        code: "AWA25",
        password: "Tamarin-2026",
    };

    const render = async (
        open: boolean,
        signup = vi.fn(() => of({ message: "ok" })),
        codeAvailable = vi.fn(() => of({ code: "AWA25", available: true })),
    ) => {
        await TestBed.configureTestingModule({
            imports: [ReferrerSignup],
            providers: [
                provideRouter([]),
                {
                    provide: ReferrerAuthService,
                    useValue: { signup, codeAvailable, resendVerification: vi.fn() },
                },
                {
                    provide: ReferrerSignupStatus,
                    useValue: {
                        reload: () => undefined,
                        open: () => open,
                        state: () => open,
                        rate: () => 20,
                    },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(ReferrerSignup);
        fixture.detectChanges();
        return { fixture, el: fixture.nativeElement as HTMLElement, signup, codeAvailable };
    };

    const submit = (el: HTMLElement) =>
        el.querySelector<HTMLButtonElement>("button[type=submit]")!.click();

    afterEach(() => vi.useRealTimers());

    it("should show that signup is closed when the owner closed it", async () => {
        const { el } = await render(false);

        expect(el.textContent).toContain("Inscriptions fermées");
        expect(el.querySelector("form")).toBeNull();
    });

    it("should not send an incomplete form", async () => {
        const { fixture, el, signup } = await render(true);

        submit(el);
        fixture.detectChanges();

        expect(signup).not.toHaveBeenCalled();
        expect(el.textContent).toContain("Obligatoire.");
    });

    it("should send the code and the password, then ask to verify the address", async () => {
        const { fixture, el, signup } = await render(true);

        fixture.componentInstance.form.setValue(filled);
        submit(el);
        fixture.detectChanges();

        expect(signup).toHaveBeenCalledWith({
            firstName: "Awa",
            lastName: "Ouédraogo",
            email: "awa@example.com",
            phone: "+22670123456",
            code: "AWA25",
            password: "Tamarin-2026",
        });
        expect(el.textContent).toContain("Vérifiez votre adresse");
        expect(el.textContent).toContain("awa@example.com");
    });

    it("should write the code in capitals and say when it is free", async () => {
        vi.useFakeTimers();
        const { fixture, el, codeAvailable } = await render(true);

        fixture.componentInstance.form.controls.code.setValue("awa25");
        vi.advanceTimersByTime(450);
        fixture.detectChanges();

        expect(fixture.componentInstance.form.controls.code.value).toBe("AWA25");
        expect(codeAvailable).toHaveBeenCalledWith("AWA25");
        expect(el.textContent).toContain("Libre.");
        expect(el.textContent).toContain("register?ref=AWA25");
    });

    it("should say simply that a code is already taken and block the form", async () => {
        vi.useFakeTimers();
        const { fixture, el, signup } = await render(
            true,
            undefined,
            vi.fn(() => of({ code: "AWA25", available: false })),
        );

        fixture.componentInstance.form.setValue(filled);
        vi.advanceTimersByTime(450);
        submit(el);
        fixture.detectChanges();

        expect(el.textContent).toContain("Ce code est déjà pris");
        expect(signup).not.toHaveBeenCalled();
    });

    it("should refuse a code with an accent", async () => {
        const { fixture, el, signup } = await render(true);

        fixture.componentInstance.form.setValue({ ...filled, code: "ÉTÉ1" });
        submit(el);
        fixture.detectChanges();

        expect(signup).not.toHaveBeenCalled();
        expect(el.textContent).toContain("4 à 12 lettres ou chiffres, sans espace ni accent.");
    });

    it("should show under the field a code taken by someone else meanwhile", async () => {
        const signup = vi.fn(() =>
            throwError(
                () =>
                    new HttpErrorResponse({
                        status: 409,
                        error: { message: "Pris", code: "REFERRAL_CODE_TAKEN" },
                    }),
            ),
        );
        const { fixture, el } = await render(true, signup);

        fixture.componentInstance.form.setValue(filled);
        submit(el);
        fixture.detectChanges();

        expect(el.textContent).toContain("Ce code est déjà pris");
        expect(el.querySelector(".alert-error")).toBeNull();
    });

    it("should switch to closed when the server says signup was just closed", async () => {
        const signup = vi.fn(() =>
            throwError(
                () =>
                    new HttpErrorResponse({
                        status: 403,
                        error: { message: "Fermé", code: "REFERRER_SIGNUP_CLOSED" },
                    }),
            ),
        );
        const { fixture, el } = await render(true, signup);

        fixture.componentInstance.form.setValue(filled);
        submit(el);
        fixture.detectChanges();

        expect(el.textContent).toContain("Inscriptions fermées");
    });

    it("should show the rate chosen by the owner", async () => {
        const { el } = await render(true);

        expect(el.textContent).toContain("20 %");
    });
});
