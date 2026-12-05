import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, signal } from "@angular/core";
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { RouterLink } from "@angular/router";

import { Icon } from "../../../shared/icon/icon";
import { ReferrerAuthService } from "../referrer-auth.service";
import { serverMessage } from "../server-message";

@Component({
    selector: "app-referrer-forgot-password",
    imports: [ReactiveFormsModule, RouterLink, Icon],
    templateUrl: "./referrer-forgot-password.html",
    styleUrls: ["../../auth/auth-form.css", "../referrer-auth.css"],
})
export class ReferrerForgotPassword {
    private auth = inject(ReferrerAuthService);

    email = inject(NonNullableFormBuilder).control("", [Validators.required, Validators.email]);

    loading = signal(false);
    error = signal<string | null>(null);
    // La réponse est la même que l'adresse ait un espace ou non
    sent = signal(false);
    protected submitted = signal(false);

    hasError(code: string) {
        return this.submitted() && this.email.hasError(code);
    }

    submit() {
        this.submitted.set(true);
        if (this.email.invalid) return;

        this.loading.set(true);
        this.error.set(null);

        this.auth.forgotPassword(this.email.value.trim().toLowerCase()).subscribe({
            next: () => {
                this.loading.set(false);
                this.sent.set(true);
            },
            error: (err: HttpErrorResponse) => {
                this.loading.set(false);
                this.error.set(serverMessage(err));
            },
        });
    }
}
