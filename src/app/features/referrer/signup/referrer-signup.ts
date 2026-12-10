import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
    NonNullableFormBuilder,
    ReactiveFormsModule,
    ValidatorFn,
    Validators,
} from "@angular/forms";
import { RouterLink } from "@angular/router";
import { catchError, debounceTime, distinctUntilChanged, filter, of, switchMap, tap } from "rxjs";

import { VisitorTracker } from "../../../core/visitor/visitor-tracker.service";
import { Icon } from "../../../shared/icon/icon";
import { PhoneField } from "../../../shared/phone-field/phone-field";
import { PasswordHint } from "../../auth/password-hint/password-hint";
import { ReferrerAuthService } from "../referrer-auth.service";
import { ReferrerSignupStatus } from "../referrer-signup-status.service";
import { ResendVerification } from "../resend-verification/resend-verification";
import { serverMessage } from "../server-message";

// 8 à 15 chiffres avec l'indicatif, comme l'API
const phoneLength: ValidatorFn = (control) => {
    const digits = String(control.value ?? "").replace(/\D/g, "");
    return !digits || (digits.length >= 8 && digits.length <= 15) ? null : { phone: true };
};

// Comme l'API : 4 à 12 lettres sans accent ou chiffres ; BK est réservé aux anciens codes
const CODE_PATTERN = /^(?!BK)[A-Z0-9]{4,12}$/i;

type Field = "firstName" | "lastName" | "email" | "phone" | "code" | "password";
type CodeState = "idle" | "checking" | "free" | "taken";

// Inscription d'un partenaire : son code promo et son mot de passe tout de suite,
// puis un e-mail sert seulement à vérifier l'adresse
@Component({
    selector: "app-referrer-signup",
    imports: [ReactiveFormsModule, RouterLink, Icon, PhoneField, PasswordHint, ResendVerification],
    templateUrl: "./referrer-signup.html",
    styleUrls: ["../../auth/auth-form.css", "../referrer-auth.css", "./referrer-signup.css"],
})
export class ReferrerSignup {
    private tracker = inject(VisitorTracker);
    private auth = inject(ReferrerAuthService);
    protected status = inject(ReferrerSignupStatus);

    form = inject(NonNullableFormBuilder).group({
        firstName: ["", [Validators.required, Validators.maxLength(50)]],
        lastName: ["", [Validators.required, Validators.maxLength(50)]],
        email: ["", [Validators.required, Validators.email]],
        phone: ["", [Validators.required, phoneLength]],
        code: ["", [Validators.required, Validators.pattern(CODE_PATTERN)]],
        password: ["", [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    });

    protected defaultCode = "226";
    // Le lien que le partenaire partagera, montré pendant qu'il choisit son code
    protected linkBase = `${location.host}/register?ref=`;

    loading = signal(false);
    error = signal<string | null>(null);
    closed = signal(false);
    sentTo = signal<string | null>(null);
    showPassword = signal(false);
    codeState = signal<CodeState>("idle");
    protected submitted = signal(false);

    constructor() {
        // L'état peut avoir changé depuis le chargement de la page qui a mené ici
        this.status.reload();

        // Le code est écrit en majuscules et sa disponibilité vérifiée pendant la saisie
        this.form.controls.code.valueChanges
            .pipe(
                tap((value) => {
                    const upper = value.toUpperCase().replace(/\s/g, "");
                    if (upper !== value)
                        this.form.controls.code.setValue(upper, { emitEvent: false });
                    this.codeState.set(CODE_PATTERN.test(upper) ? "checking" : "idle");
                }),
                debounceTime(400),
                distinctUntilChanged(),
                filter(() => this.codeState() === "checking"),
                switchMap(() =>
                    this.auth
                        .codeAvailable(this.form.controls.code.value)
                        .pipe(catchError(() => of(null))),
                ),
                takeUntilDestroyed(),
            )
            .subscribe((result) => {
                // Serveur injoignable : l'API revérifie le code à l'inscription
                if (!result) this.codeState.set("idle");
                else this.codeState.set(result.available ? "free" : "taken");
            });
    }

    hasError(field: Field, code: string) {
        return this.submitted() && this.form.controls[field].hasError(code);
    }

    isInvalid(field: Field) {
        return this.submitted() && this.form.controls[field].invalid;
    }

    codeInvalid() {
        return this.codeState() === "taken" || this.isInvalid("code");
    }

    submit() {
        this.submitted.set(true);
        if (this.form.invalid || this.codeState() === "taken") return;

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
                code: value.code,
                password: value.password,
            })
            .subscribe({
                next: () => {
                    this.loading.set(false);
                    this.sentTo.set(email);
                    this.tracker.event("partner_signup");
                },
                error: (err: HttpErrorResponse) => {
                    this.loading.set(false);
                    if (err.error?.code === "REFERRER_SIGNUP_CLOSED") this.closed.set(true);
                    // Code pris entre la vérification et l'envoi : le message va sous le champ
                    if (err.error?.code === "REFERRAL_CODE_TAKEN") {
                        this.codeState.set("taken");
                        return;
                    }
                    this.error.set(serverMessage(err));
                },
            });
    }
}
