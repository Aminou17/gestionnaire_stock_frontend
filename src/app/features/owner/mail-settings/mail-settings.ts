import { HttpErrorResponse } from "@angular/common/http";
import { Component, computed, effect, inject, signal, untracked, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import {
    AbstractControl,
    NonNullableFormBuilder,
    ReactiveFormsModule,
    ValidationErrors,
    Validators,
} from "@angular/forms";

import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { ToastService } from "../../../shared/toast/toast.service";
import { MailSettings, MailSettingsService } from "../mail-settings.service";
import { SecureConfirm } from "../referral/secure-confirm/secure-confirm";

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

// Google donne 16 lettres, souvent affichées en 4 groupes séparés par des espaces
const APP_PASSWORD = /^[a-zA-Z]{16}$/;

// Une espace collée avec l'adresse ne doit pas la rendre invalide
const emailValidator = (control: AbstractControl): ValidationErrors | null =>
    EMAIL.test(String(control.value ?? "").trim()) ? null : { email: true };

const appPasswordValidator = (control: AbstractControl): ValidationErrors | null => {
    const value = String(control.value ?? "").replace(/\s+/g, "");
    return !value || APP_PASSWORD.test(value) ? null : { appPassword: true };
};

// Adresse qui envoie les e-mails du logiciel (mot de passe oublié, invitations, alertes).
// Brevo, réglé sur le serveur, passe avant ; sinon le compte Gmail enregistré ici.
@Component({
    selector: "app-mail-settings",
    imports: [ReactiveFormsModule, PageHeader, Icon, SecureConfirm],
    templateUrl: "./mail-settings.html",
    styleUrls: ["../settings/settings-rows.css", "./mail-settings.css"],
})
export class MailSettingsPage {
    private service = inject(MailSettingsService);
    private fb = inject(NonNullableFormBuilder);
    private toast = inject(ToastService);

    private confirm = viewChild.required(SecureConfirm);

    settings = rxResource({ stream: () => this.service.get() });

    form = this.fb.group({
        gmailUser: ["", [Validators.required, emailValidator, Validators.maxLength(150)]],
        gmailPassword: ["", appPasswordValidator],
    });

    testing = signal(false);
    message = signal<{ ok: boolean; text: string } | null>(null);

    current = computed(() => (this.settings.hasValue() ? this.settings.value() : null));

    constructor() {
        effect(() => {
            const settings = this.current();
            if (!settings) return;
            // Un rechargement ne doit pas effacer une saisie en cours
            untracked(() => {
                if (!this.form.dirty) this.fill(settings);
            });
        });
    }

    private fill(settings: MailSettings) {
        this.form.reset({ gmailUser: settings.gmailUser ?? "", gmailPassword: "" });
    }

    invalid(name: "gmailUser" | "gmailPassword") {
        const control = this.form.controls[name];
        return control.touched && control.invalid;
    }

    // Le mot de passe est obligatoire tant qu'aucun n'est enregistré
    needsPassword() {
        return !this.current()?.hasPassword;
    }

    async save() {
        const { gmailUser, gmailPassword } = this.form.getRawValue();
        this.message.set(null);

        if (this.form.invalid || (this.needsPassword() && !gmailPassword.trim())) {
            this.form.markAllAsTouched();
            this.message.set({
                ok: false,
                text: this.form.controls.gmailUser.invalid
                    ? "Indiquez une adresse Gmail valide."
                    : "Indiquez le mot de passe d'application : 16 lettres données par Google.",
            });
            return;
        }

        const saved = await this.confirm().ask({
            title: "Enregistrer le compte Gmail ?",
            text: `Les e-mails pourront partir depuis ${gmailUser.trim()}.`,
            confirmLabel: "Enregistrer",
            run: (password) => this.service.save(gmailUser.trim(), gmailPassword.trim(), password),
        });
        if (!saved) return;

        this.fill(saved);
        this.settings.set(saved);
        this.toast.show("Compte Gmail enregistré");
    }

    async remove() {
        this.message.set(null);

        const removed = await this.confirm().ask({
            title: "Retirer le compte Gmail ?",
            text: "Sans autre réglage sur le serveur, plus aucun e-mail ne partira.",
            confirmLabel: "Retirer",
            danger: true,
            run: (password) => this.service.remove(password),
        });
        if (!removed) return;

        this.fill(removed);
        this.settings.set(removed);
        this.toast.show("Compte Gmail retiré");
    }

    test() {
        this.testing.set(true);
        this.message.set(null);

        this.service.sendTest().subscribe({
            next: (res) => {
                this.testing.set(false);
                this.message.set({ ok: true, text: res.message });
            },
            error: (err: HttpErrorResponse) => {
                this.testing.set(false);
                this.message.set({
                    ok: false,
                    text: err.error?.message ?? "L'e-mail d'essai n'est pas parti.",
                });
            },
        });
    }
}
