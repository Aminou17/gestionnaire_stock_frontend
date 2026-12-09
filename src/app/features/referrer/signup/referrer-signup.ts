import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, signal } from "@angular/core";
import {
    NonNullableFormBuilder,
    ReactiveFormsModule,
    ValidatorFn,
    Validators,
} from "@angular/forms";
import { RouterLink } from "@angular/router";

import { PRODUCT_NAME } from "../../../core/brand";
import { Icon } from "../../../shared/icon/icon";
import { PhoneField } from "../../../shared/phone-field/phone-field";
import { ReferrerAuthService } from "../referrer-auth.service";
import { ReferrerSignupStatus } from "../referrer-signup-status.service";
import { serverMessage } from "../server-message";

// 8 à 15 chiffres avec l'indicatif, comme l'API
const phoneLength: ValidatorFn = (control) => {
    const digits = String(control.value ?? "").replace(/\D/g, "");
    return !digits || (digits.length >= 8 && digits.length <= 15) ? null : { phone: true };
};

type Field = "firstName" | "lastName" | "email" | "phone";

// Création de son espace partenaire : un e-mail part pour choisir le mot de passe et le code
@Component({
    selector: "app-referrer-signup",
    imports: [ReactiveFormsModule, RouterLink, Icon, PhoneField],
    templateUrl: "./referrer-signup.html",
    styleUrls: ["../../auth/auth-form.css", "../referrer-auth.css"],
})
export class ReferrerSignup {
    private auth = inject(ReferrerAuthService);
    protected status = inject(ReferrerSignupStatus);

    form = inject(NonNullableFormBuilder).group({
        firstName: ["", [Validators.required, Validators.maxLength(50)]],
        lastName: ["", [Validators.required, Validators.maxLength(50)]],
        email: ["", [Validators.required, Validators.email]],
        phone: ["", [Validators.required, phoneLength]],
    });

    protected defaultCode = "226";
    protected productName = PRODUCT_NAME;

    loading = signal(false);
    error = signal<string | null>(null);
    closed = signal(false);
    sentTo = signal<string | null>(null);
    protected submitted = signal(false);

    constructor() {
        // L'état peut avoir changé depuis le chargement de la page qui a mené ici
        this.status.reload();
    }

    hasError(field: Field, code: string) {
        return this.submitted() && this.form.controls[field].hasError(code);
    }

    isInvalid(field: Field) {
        return this.submitted() && this.form.controls[field].invalid;
    }

    submit() {
        this.submitted.set(true);
        if (this.form.invalid) return;

        const value = this.form.getRawValue();
        const email = value.email.trim().toLowerCase();

        this.loading.set(true);
        this.error.set(null);

        this.auth
            .signup({
                firstName: value.firstName.trim(),
                lastName: value.lastName.trim(),
                email,
                phone: value.phone,
            })
            .subscribe({
                next: () => {
                    this.loading.set(false);
                    this.sentTo.set(email);
                },
                error: (err: HttpErrorResponse) => {
                    this.loading.set(false);
                    if (err.error?.code === "REFERRER_SIGNUP_CLOSED") this.closed.set(true);
                    this.error.set(serverMessage(err));
                },
            });
    }
}
