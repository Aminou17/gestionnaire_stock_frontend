import { HttpErrorResponse } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of, throwError } from "rxjs";

import { ReferrerAuthService } from "../referrer-auth.service";
import { ReferrerSignupStatus } from "../referrer-signup-status.service";
import { ReferrerSignup } from "./referrer-signup";

describe("ReferrerSignup", () => {
    const render = async (open: boolean, signup = vi.fn(() => of({ message: "ok" }))) => {
        await TestBed.configureTestingModule({
            imports: [ReferrerSignup],
            providers: [
                provideRouter([]),
                { provide: ReferrerAuthService, useValue: { signup } },
                {
                    provide: ReferrerSignupStatus,
                    useValue: { reload: () => undefined, open: () => open, state: () => open, rate: () => 20 },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(ReferrerSignup);
        fixture.detectChanges();
        return { fixture, el: fixture.nativeElement as HTMLElement, signup };
    };

    it("should show that signup is closed when the owner closed it", async () => {
        const { el } = await render(false);

        expect(el.textContent).toContain("Inscriptions fermées");
        expect(el.querySelector("form")).toBeNull();
    });

    it("should not send an incomplete form", async () => {
        const { fixture, el, signup } = await render(true);

        el.querySelector<HTMLButtonElement>("button[type=submit]")!.click();
        fixture.detectChanges();

        expect(signup).not.toHaveBeenCalled();
        expect(el.textContent).toContain("Le prénom est obligatoire.");
    });

    it("should send the form and ask to check the mailbox", async () => {
        const { fixture, el, signup } = await render(true);

        fixture.componentInstance.form.setValue({
            firstName: " Awa ",
            lastName: "Ouédraogo",
            email: "Awa@Example.com",
            phone: "+22670123456",
        });
        el.querySelector<HTMLButtonElement>("button[type=submit]")!.click();
        fixture.detectChanges();

        expect(signup).toHaveBeenCalledWith({
            firstName: "Awa",
            lastName: "Ouédraogo",
            email: "awa@example.com",
            phone: "+22670123456",
        });
        expect(el.textContent).toContain("Vérifiez votre boîte mail");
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

        fixture.componentInstance.form.setValue({
            firstName: "Awa",
            lastName: "Ouédraogo",
            email: "awa@example.com",
            phone: "+22670123456",
        });
        el.querySelector<HTMLButtonElement>("button[type=submit]")!.click();
        fixture.detectChanges();

        expect(el.textContent).toContain("Inscriptions fermées");
    });

    it("should show the rate chosen by the owner", async () => {
        const { el } = await render(true);

        expect(el.textContent).toContain("20 %");
    });
});
