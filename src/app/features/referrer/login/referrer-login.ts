import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, signal } from "@angular/core";
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";

import { Icon } from "../../../shared/icon/icon";
import { ReferrerAuthService } from "../referrer-auth.service";
import { ReferrerSignupStatus } from "../referrer-signup-status.service";
import { ResendVerification } from "../resend-verification/resend-verification";
import { serverMessage } from "../server-message";

@Component({
    selector: "app-referrer-login",
    imports: [ReactiveFormsModule, RouterLink, Icon, ResendVerification],
    templateUrl: "./referrer-login.html",
    styleUrls: ["../../auth/auth-form.css", "../referrer-auth.css"],
})
export class ReferrerLogin {
    private auth = inject(ReferrerAuthService);
    private router = inject(Router);
    protected signup = inject(ReferrerSignupStatus);

    // Arrivée depuis la vérification de l'adresse : l'e-mail est déjà rempli
    form = inject(NonNullableFormBuilder).group({
        email: [
            inject(ActivatedRoute).snapshot.queryParamMap.get("email") ?? "",
            [Validators.required, Validators.email],
        ],
        password: ["", Validators.required],
    });

    loading = signal(false);
    error = signal<string | null>(null);
    // Bon mot de passe, mais l'adresse attend encore son lien de vérification
    unverified = signal<string | null>(null);
    showPassword = signal(false);
    protected submitted = signal(false);

    hasError(field: "email" | "password", code: string) {
        return this.submitted() && this.form.controls[field].hasError(code);
    }

    submit() {
        this.submitted.set(true);
        if (this.form.invalid) return;

        this.loading.set(true);
        this.error.set(null);
        this.unverified.set(null);

        const { password } = this.form.getRawValue();
        const email = this.form.controls.email.value.trim().toLowerCase();

        this.auth.login(email, password).subscribe({
            next: () => this.router.navigate(["/referrer"]),
            error: (err: HttpErrorResponse) => {
                this.loading.set(false);
                if (err.error?.code === "REFERRER_EMAIL_UNVERIFIED") this.unverified.set(email);
                else this.error.set(serverMessage(err));
            },
        });
    }
}
