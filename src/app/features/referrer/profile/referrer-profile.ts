import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, computed, effect, inject, signal, viewChild } from "@angular/core";
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";

import { ThemeService } from "../../../core/theme/theme.service";
import { Icon } from "../../../shared/icon/icon";
import { PhoneField } from "../../../shared/phone-field/phone-field";
import { ToastService } from "../../../shared/toast/toast.service";
import { PasswordHint } from "../../auth/password-hint/password-hint";
import { PAYOUT_METHOD_LABELS, PayoutMethod } from "../../owner/referral/referral.model";
import { ReferrerAuthService } from "../referrer-auth.service";
import { ReferrerService } from "../referrer.service";
import { RulesList } from "../rules-list/rules-list";
import { serverMessage } from "../server-message";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

const phoneValid = (value: string) => {
    const digits = value.replace(/\D/g, "");
    return value.trim().startsWith("+") && digits.length >= 8 && digits.length <= 15;
};

@Component({
    selector: "app-referrer-profile",
    imports: [ShopDatePipe, ReactiveFormsModule, Icon, PhoneField, PasswordHint, RulesList],
    templateUrl: "./referrer-profile.html",
    styleUrls: [
        "../../../shared/dialog/dialog.css",
        "../referrer-space.css",
        "./referrer-profile.css",
    ],
})
export class ReferrerProfile {
    protected auth = inject(ReferrerAuthService);
    protected theme = inject(ThemeService);
    private referrer = inject(ReferrerService);
    private toast = inject(ToastService);
    private fb = inject(NonNullableFormBuilder);

    protected methodLabels = PAYOUT_METHOD_LABELS;
    protected methods: PayoutMethod[] = ["orange_money", "moov_money"];

    // --- informations

    info = this.fb.group({
        firstName: ["", [Validators.required, Validators.maxLength(50)]],
        lastName: ["", [Validators.required, Validators.maxLength(50)]],
        phone: ["", Validators.required],
    });
    infoBusy = signal(false);
    infoError = signal<string | null>(null);
    infoSubmitted = signal(false);

    constructor() {
        // Le formulaire se remplit dès que le profil est connu, sans écraser une saisie en cours
        effect(() => {
            const r = this.auth.referrer();
            if (r && this.info.pristine) {
                this.info.reset({ firstName: r.firstName, lastName: r.lastName, phone: r.phone });
            }
        });
    }

    invalidInfo(name: "firstName" | "lastName" | "phone") {
        const control = this.info.controls[name];
        if (name === "phone") return this.infoSubmitted() && !phoneValid(control.value);
        return this.infoSubmitted() && control.invalid;
    }

    saveInfo() {
        this.infoSubmitted.set(true);
        const value = this.info.getRawValue();
        if (this.info.invalid || !phoneValid(value.phone)) return;

        this.infoBusy.set(true);
        this.infoError.set(null);

        this.referrer
            .updateProfile({
                firstName: value.firstName.trim(),
                lastName: value.lastName.trim(),
                phone: value.phone,
            })
            .subscribe({
                next: (referrer) => {
                    this.infoBusy.set(false);
                    this.auth.updateReferrer(referrer);
                    this.info.markAsPristine();
                    this.toast.show("Informations enregistrées");
                },
                error: (err: HttpErrorResponse) => {
                    this.infoBusy.set(false);
                    this.infoError.set(serverMessage(err));
                },
            });
    }

    // --- numéro de retrait : code envoyé par e-mail, puis confirmation

    private phoneDialog = viewChild.required<ElementRef<HTMLDialogElement>>("phoneDialog");
    phoneStep = signal<"number" | "code">("number");
    payoutMethod = signal<PayoutMethod>("orange_money");
    payoutPhone = this.fb.control("");
    code = this.fb.control("");
    sentTo = signal("");
    phoneBusy = signal(false);
    phoneError = signal<string | null>(null);

    lockHours = computed(() => this.auth.profile()?.rules.phoneLockHours ?? 48);

    lockedUntil = computed(() => {
        const changed = this.auth.referrer()?.payoutPhoneChangedAt;
        if (!changed) return null;
        const until = new Date(new Date(changed).getTime() + this.lockHours() * 3600 * 1000);
        return until > new Date() ? until : null;
    });

    openPhone() {
        const r = this.auth.referrer();
        this.phoneStep.set("number");
        this.payoutMethod.set(r?.payoutMethod ?? "orange_money");
        this.payoutPhone.reset(r?.payoutPhone ?? r?.phone ?? "");
        this.code.reset("");
        this.phoneError.set(null);
        this.phoneDialog().nativeElement.showModal();
    }

    closePhone() {
        if (!this.phoneBusy()) this.phoneDialog().nativeElement.close();
    }

    sendCode() {
        if (!phoneValid(this.payoutPhone.value)) {
            this.phoneError.set("Le numéro n'est pas valide.");
            return;
        }

        this.phoneBusy.set(true);
        this.phoneError.set(null);

        this.referrer.requestPayoutPhone(this.payoutMethod(), this.payoutPhone.value).subscribe({
            next: (res) => {
                this.phoneBusy.set(false);
                this.sentTo.set(res.sentTo);
                this.phoneStep.set("code");
            },
            error: (err: HttpErrorResponse) => {
                this.phoneBusy.set(false);
                this.phoneError.set(serverMessage(err));
            },
        });
    }

    confirmCode() {
        const code = this.code.value.replace(/\D/g, "");
        if (code.length !== 6) {
            this.phoneError.set("Le code a 6 chiffres.");
            return;
        }

        this.phoneBusy.set(true);
        this.phoneError.set(null);

        this.referrer.confirmPayoutPhone(code).subscribe({
            next: (referrer) => {
                this.phoneBusy.set(false);
                this.auth.updateReferrer(referrer);
                this.phoneDialog().nativeElement.close();
                this.toast.show("Numéro de retrait changé");
            },
            error: (err: HttpErrorResponse) => {
                this.phoneBusy.set(false);
                this.phoneError.set(serverMessage(err));
                this.code.reset("");
            },
        });
    }

    // --- mot de passe

    password = this.fb.group({
        currentPassword: ["", Validators.required],
        newPassword: ["", [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    });
    passwordBusy = signal(false);
    passwordError = signal<string | null>(null);
    passwordSubmitted = signal(false);
    showPassword = signal(false);

    sendingReset = signal(false);
    resetMessage = signal<{ ok: boolean; text: string } | null>(null);

    // Même appel que la page Mot de passe oublié, avec l'adresse du compte connecté
    sendReset() {
        const email = this.auth.referrer()?.email;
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
            error: (err: HttpErrorResponse) => {
                this.sendingReset.set(false);
                this.resetMessage.set({
                    ok: false,
                    text: serverMessage(err, "Impossible d'envoyer le lien. Réessayez."),
                });
            },
        });
    }

    invalidPassword(name: "currentPassword" | "newPassword") {
        return this.passwordSubmitted() && this.password.controls[name].invalid;
    }

    savePassword() {
        this.passwordSubmitted.set(true);
        if (this.password.invalid) return;

        this.passwordBusy.set(true);
        this.passwordError.set(null);

        const { currentPassword, newPassword } = this.password.getRawValue();

        this.referrer.changePassword(currentPassword, newPassword).subscribe({
            next: (res) => {
                this.passwordBusy.set(false);
                // Les autres appareils sont déconnectés ; celui-ci garde sa session avec le nouveau jeton
                this.auth.saveToken(res.token);
                this.password.reset();
                this.passwordSubmitted.set(false);
                this.toast.show("Mot de passe changé");
            },
            error: (err: HttpErrorResponse) => {
                this.passwordBusy.set(false);
                this.passwordError.set(serverMessage(err));
            },
        });
    }
}
