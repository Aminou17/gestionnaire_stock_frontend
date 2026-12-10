import { Component, ElementRef, inject, signal, viewChild } from "@angular/core";
import {
    AbstractControl,
    NonNullableFormBuilder,
    ReactiveFormsModule,
    ValidationErrors,
    Validators,
} from "@angular/forms";

import { AuthService } from "../../../../core/auth/auth.service";
import { PageHeader } from "../../../../layout/page-header/page-header";
import { Avatar } from "../../../../shared/avatar/avatar";
import { Icon } from "../../../../shared/icon/icon";
import { ToastService } from "../../../../shared/toast/toast.service";
import { errorText } from "../../../settings/error-text";
import { TwoFactorCard } from "../../../settings/settings-password/two-factor-card/two-factor-card";

const passwordsMatch = (group: AbstractControl): ValidationErrors | null => {
    const { newPassword, confirmPassword } = group.getRawValue();

    return newPassword === confirmPassword ? null : { mismatch: true };
};

// Compte du propriétaire, comme le profil de Stripe : qui est connecté, puis des lignes d'action.
// Le mot de passe se change dans une fenêtre ; la double authentification garde sa carte.
@Component({
    selector: "app-owner-account",
    imports: [ReactiveFormsModule, PageHeader, Avatar, Icon, TwoFactorCard],
    templateUrl: "./owner-account.html",
    styleUrls: [
        "../../../../shared/dialog/dialog.css",
        "../settings-rows.css",
        "./owner-account.css",
    ],
})
export class OwnerAccount {
    protected auth = inject(AuthService);
    private fb = inject(NonNullableFormBuilder);
    private toast = inject(ToastService);

    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("passwordDialog");

    passwordForm = this.fb.group(
        {
            currentPassword: ["", Validators.required],
            newPassword: ["", [Validators.required, Validators.minLength(8)]],
            confirmPassword: ["", Validators.required],
        },
        { validators: passwordsMatch },
    );

    savingPassword = signal(false);
    passwordError = signal<string | null>(null);

    sendingReset = signal(false);
    resetMessage = signal<{ ok: boolean; text: string } | null>(null);

    askingLogoutAll = signal(false);
    loggingOutAll = signal(false);
    logoutAllMessage = signal<string | null>(null);

    invalidPassword(name: keyof typeof this.passwordForm.controls) {
        const control = this.passwordForm.controls[name];
        return control.touched && control.invalid;
    }

    mismatch() {
        return (
            this.passwordForm.controls.confirmPassword.touched &&
            this.passwordForm.hasError("mismatch")
        );
    }

    openPassword() {
        this.passwordForm.reset();
        this.passwordError.set(null);
        this.resetMessage.set(null);
        this.dialog().nativeElement.showModal();
    }

    closePassword() {
        if (!this.savingPassword()) this.dialog().nativeElement.close();
    }

    onCancel(event: Event) {
        if (this.savingPassword()) event.preventDefault();
    }

    savePassword() {
        this.passwordForm.markAllAsTouched();
        if (this.passwordForm.invalid) return;

        const { currentPassword, newPassword } = this.passwordForm.getRawValue();
        this.savingPassword.set(true);
        this.passwordError.set(null);

        this.auth.changePassword(currentPassword, newPassword).subscribe({
            next: () => {
                this.savingPassword.set(false);
                this.dialog().nativeElement.close();
                this.toast.show("Mot de passe modifié");
            },
            error: (err) => {
                this.savingPassword.set(false);
                this.passwordError.set(errorText(err, "Impossible de modifier le mot de passe."));
            },
        });
    }

    // Même appel que la page Mot de passe oublié, avec l'adresse du compte connecté
    sendReset() {
        const email = this.auth.user()?.email;
        if (!email || this.sendingReset()) return;

        this.sendingReset.set(true);
        this.resetMessage.set(null);

        this.auth.forgotPassword(email).subscribe({
            next: () => {
                this.sendingReset.set(false);
                this.resetMessage.set({
                    ok: true,
                    text: `Lien envoyé à ${email}. Il est valable 30 minutes.`,
                });
            },
            error: (err) => {
                this.sendingReset.set(false);
                this.resetMessage.set({
                    ok: false,
                    text: errorText(err, "Impossible d'envoyer le lien. Réessayez."),
                });
            },
        });
    }

    logoutAll() {
        this.loggingOutAll.set(true);
        this.logoutAllMessage.set(null);

        this.auth.logoutAll().subscribe({
            error: (err) => {
                // La confirmation reste ouverte : l'erreur s'affiche près des boutons
                this.loggingOutAll.set(false);
                this.logoutAllMessage.set(
                    errorText(err, "Impossible de vous déconnecter partout."),
                );
            },
        });
    }
}
