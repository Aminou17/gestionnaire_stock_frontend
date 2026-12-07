import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, signal } from "@angular/core";
import {
    AbstractControl,
    NonNullableFormBuilder,
    ReactiveFormsModule,
    ValidationErrors,
    Validators,
} from "@angular/forms";
import { ActivatedRoute, RouterLink } from "@angular/router";

import { Icon } from "../../../shared/icon/icon";
import { PasswordHint } from "../../auth/password-hint/password-hint";
import { ReferrerAuthService } from "../referrer-auth.service";
import { serverMessage } from "../server-message";

const passwordsMatch = (group: AbstractControl): ValidationErrors | null => {
    const { newPassword, confirmPassword } = group.getRawValue();
    return newPassword === confirmPassword ? null : { mismatch: true };
};

// Lien reçu par e-mail : à la création du compte (valable 72 heures) ou après un oubli (30 minutes)
@Component({
    selector: "app-referrer-set-password",
    imports: [ReactiveFormsModule, RouterLink, Icon, PasswordHint],
    templateUrl: "./referrer-set-password.html",
    styleUrl: "../../auth/auth-form.css",
})
export class ReferrerSetPassword {
    private auth = inject(ReferrerAuthService);
    private params = inject(ActivatedRoute).snapshot.queryParamMap;
    private token = this.params.get("token") ?? "";

    // Le lien d'accueil laisse choisir son code de parrainage, pas celui d'un mot de passe oublié
    chooseCode = this.params.get("welcome") === "1";

    form = inject(NonNullableFormBuilder).group(
        {
            newPassword: [
                "",
                [Validators.required, Validators.minLength(8), Validators.maxLength(72)],
            ],
            confirmPassword: ["", Validators.required],
            code: ["", [Validators.pattern(/^[A-Za-z0-9]{4,12}$/)]],
        },
        { validators: passwordsMatch },
    );

    hasToken = /^[a-f0-9]{64}$/.test(this.token);
    loading = signal(false);
    error = signal<string | null>(null);
    expired = signal(false);
    done = signal(false);
    showPassword = signal(false);
    protected submitted = signal(false);

    invalid(name: "newPassword" | "confirmPassword" | "code") {
        return this.submitted() && this.form.controls[name].invalid;
    }

    submit() {
        this.submitted.set(true);
        if (this.form.invalid) return;

        this.loading.set(true);
        this.error.set(null);

        const { newPassword, code } = this.form.getRawValue();

        this.auth
            .setPassword(this.token, newPassword, this.chooseCode ? code.trim() : "")
            .subscribe({
                next: () => {
                    this.loading.set(false);
                    // Une session ouverte sur cet appareil ne vaut plus rien
                    this.auth.clearSession();
                    this.done.set(true);
                },
                error: (err: HttpErrorResponse) => {
                    this.loading.set(false);
                    if (err.status === 400 && /lien/i.test(err.error?.message ?? "")) {
                        this.expired.set(true);
                    } else {
                        this.error.set(serverMessage(err));
                    }
                },
            });
    }
}
