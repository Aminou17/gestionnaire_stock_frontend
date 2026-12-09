import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, signal } from "@angular/core";
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";

import { Icon } from "../../../shared/icon/icon";
import { ReferrerAuthService } from "../referrer-auth.service";
import { ReferrerSignupStatus } from "../referrer-signup-status.service";
import { serverMessage } from "../server-message";

@Component({
    selector: "app-referrer-login",
    imports: [ReactiveFormsModule, RouterLink, Icon],
    templateUrl: "./referrer-login.html",
    styleUrls: ["../../auth/auth-form.css", "../referrer-auth.css"],
})
export class ReferrerLogin {
    private auth = inject(ReferrerAuthService);
    private router = inject(Router);
    protected signup = inject(ReferrerSignupStatus);

    form = inject(NonNullableFormBuilder).group({
        email: ["", [Validators.required, Validators.email]],
        password: ["", Validators.required],
    });

    loading = signal(false);
    error = signal<string | null>(null);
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

        const { email, password } = this.form.getRawValue();

        this.auth.login(email.trim().toLowerCase(), password).subscribe({
            next: () => this.router.navigate(["/referrer"]),
            error: (err: HttpErrorResponse) => {
                this.loading.set(false);
                this.error.set(serverMessage(err));
            },
        });
    }
}
