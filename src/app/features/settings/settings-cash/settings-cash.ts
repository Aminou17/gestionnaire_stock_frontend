import { Component, DestroyRef, effect, inject, signal, untracked, viewChild } from "@angular/core";
import { rxResource, takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";

import { filter } from "rxjs";

import { CashSettings, CashSettingsService } from "../../../core/cash/cash-settings.service";
import { AmountInput } from "../../../shared/amount-input/amount-input";
import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { errorText } from "../error-text";
import { SettingsHistory } from "../settings-history/settings-history";
import { HasUnsavedChanges } from "../unsaved-changes.guard";
import { UnsavedDialog } from "../unsaved-dialog/unsaved-dialog";
import { getBackLink } from "../../../core/back-link";

@Component({
    selector: "app-settings-cash",
    imports: [ReactiveFormsModule, PageHeader, Icon, UnsavedDialog, SettingsHistory, AmountInput],
    templateUrl: "./settings-cash.html",
    styleUrls: ["../settings-section.css", "./settings-cash.css"],
})
export class SettingsCash implements HasUnsavedChanges {
    protected back = getBackLink("/settings", "Retour aux paramètres");
    private cashService = inject(CashSettingsService);
    private destroyRef = inject(DestroyRef);
    private fb = inject(NonNullableFormBuilder);

    settings = rxResource({ stream: () => this.cashService.getSettings() });

    form = this.fb.group({
        blindClose: true,
        // Vide : tout l'argent compté reste dans le tiroir
        drawerFloat: new FormControl<number | null>(null, { validators: [Validators.min(0)] }),
        // Vide ou 0 : tout écart demande une raison
        gapTolerance: new FormControl<number | null>(null, { validators: [Validators.min(0)] }),
    });

    saving = signal(false);
    // Relit la dernière modification affichée en bas de page après chaque enregistrement
    saveCount = signal(0);
    private leaveDialog = viewChild.required(UnsavedDialog);
    message = signal<{ ok: boolean; text: string } | null>(null);

    constructor() {
        // dirty est faux après un reset : seule une saisie de l'utilisateur efface le message
        this.form.valueChanges
            .pipe(
                filter(() => this.form.dirty),
                takeUntilDestroyed(),
            )
            .subscribe(() => this.message.set(null));

        effect(() => {
            if (!this.settings.hasValue()) return;

            const settings = this.settings.value();
            untracked(() => this.form.reset(this.toForm(settings)));
        });
    }

    canLeave() {
        // Quitter pendant l'envoi annulerait la requête sans que l'on sache si elle a abouti
        if (this.saving()) return false;

        return !this.form.dirty || this.leaveDialog().ask();
    }

    cancel() {
        this.message.set(null);
        if (this.settings.hasValue()) {
            this.form.reset(this.toForm(this.settings.value()));
        }
    }

    private toForm(settings: CashSettings) {
        return {
            blindClose: settings.blind_close,
            drawerFloat: settings.drawer_float,
            gapTolerance: settings.gap_tolerance || null,
        };
    }

    save() {
        if (!this.settings.hasValue()) return;
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        this.saving.set(true);
        this.message.set(null);

        // Une saisie pendant l'envoi serait effacée par la réponse du serveur
        this.form.disable({ emitEvent: false });

        this.cashService
            .updateSettings({
                blindClose: this.form.getRawValue().blindClose,
                drawerFloat: this.form.getRawValue().drawerFloat,
                gapTolerance: this.form.getRawValue().gapTolerance ?? 0,
            })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (settings) => {
                    this.saving.set(false);
                    this.form.enable({ emitEvent: false });
                    this.saveCount.update((n) => n + 1);
                    this.settings.set(settings);
                    this.message.set({
                        ok: true,
                        text: "Enregistré.",
                    });
                },
                error: (err) => {
                    this.saving.set(false);
                    this.form.enable({ emitEvent: false });
                    this.message.set({
                        ok: false,
                        text: errorText(err, "Impossible d'enregistrer. Réessayez."),
                    });
                },
            });
    }
}
