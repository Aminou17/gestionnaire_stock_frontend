import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";

import { AuthService } from "../../../../core/auth/auth.service";
import { ToastService } from "../../../../shared/toast/toast.service";
import { OwnerAccount } from "./owner-account";

describe("OwnerAccount", () => {
    let changePassword: ReturnType<typeof vi.fn>;

    // Jsdom ne connaît pas showModal : on imite l'ouverture et la fermeture
    beforeEach(() => {
        HTMLDialogElement.prototype.showModal = function () {
            this.setAttribute("open", "");
        };
        HTMLDialogElement.prototype.close = function () {
            this.removeAttribute("open");
        };
    });

    async function render() {
        changePassword = vi.fn(() => of({ message: "ok", token: "t" }));
        await TestBed.configureTestingModule({
            imports: [OwnerAccount],
            providers: [
                provideRouter([]),
                { provide: ToastService, useValue: { show: vi.fn() } },
                {
                    provide: AuthService,
                    useValue: {
                        user: signal({ name: "Awa Traoré", email: "awa@exemple.com" }),
                        isOwner: () => true,
                        isAdmin: () => false,
                        refreshUser: () => of(null),
                        changePassword,
                        forgotPassword: vi.fn(),
                        logoutAll: vi.fn(),
                    },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(OwnerAccount);
        await fixture.whenStable();
        fixture.detectChanges();
        return fixture;
    }

    it("should show who is connected", async () => {
        const fixture = await render();

        expect(fixture.nativeElement.textContent).toContain("awa@exemple.com");
    });

    it("should refuse two different new passwords", async () => {
        const fixture = await render();
        const page = fixture.componentInstance;

        page.openPassword();
        page.passwordForm.setValue({
            currentPassword: "ancien",
            newPassword: "nouveau123",
            confirmPassword: "nouveau124",
        });
        page.savePassword();

        expect(changePassword).not.toHaveBeenCalled();
    });

    it("should change the password and close the window", async () => {
        const fixture = await render();
        const page = fixture.componentInstance;
        const dialog = fixture.nativeElement.querySelector("dialog") as HTMLDialogElement;

        page.openPassword();
        expect(dialog.open).toBe(true);
        page.passwordForm.setValue({
            currentPassword: "ancien",
            newPassword: "nouveau123",
            confirmPassword: "nouveau123",
        });
        page.savePassword();

        expect(changePassword).toHaveBeenCalledWith("ancien", "nouveau123");
        expect(dialog.open).toBe(false);
    });
});
