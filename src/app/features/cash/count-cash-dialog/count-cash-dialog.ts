import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, computed, inject, output, signal, viewChild } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import {
    FormControl,
    NonNullableFormBuilder,
    ReactiveFormsModule,
    Validators,
} from "@angular/forms";

import { CashSession } from "../../../core/cash/cash.model";
import { CashSessionService } from "../../../core/cash/cash-session.service";
import { AuthService } from "../../../core/auth/auth.service";
import { SaleOutboxService } from "../../../core/offline/sale-outbox.service";
import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { AmountInput } from "../../../shared/amount-input/amount-input";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

// Ce qu'il faut savoir pour ouvrir la fenêtre
export interface CountTarget {
    // Attendu dans le tiroir ; null quand le comptage est à l'aveugle
    expected: number | null;
    // Caisse précise (jour passé non compté, ou comptage à rectifier) ; sans id : la caisse du jour
    sessionId?: number;
    // YYYY-MM-DD, pour dire de quelle journée il s'agit
    sessionDate?: string;
}

@Component({
    selector: "app-count-cash-dialog",
    imports: [ShopDatePipe, Icon, ReactiveFormsModule, FcfaPipe, AmountInput],
    templateUrl: "./count-cash-dialog.html",
    styleUrls: ["../../../shared/dialog/dialog.css", "./count-cash-dialog.css"],
})
export class CountCashDialog {
    private cash = inject(CashSessionService);
    // Des ventes faites sans internet et pas encore envoyées fausseraient le solde attendu
    protected outbox = inject(SaleOutboxService);
    private fb = inject(NonNullableFormBuilder);

    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");

    // Émis quand la caisse vient d'être comptée
    counted = output();

    form = this.fb.group({
        // Vide au départ : pas de 0 à effacer avant de taper
        actualAmount: new FormControl<number | null>(null, {
            validators: [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)],
        }),
        closingNote: ["", [Validators.maxLength(300)]],
        // Facultatif : ce qu'on garde dans le tiroir pour demain, le reste est remis au propriétaire
        keep: new FormControl<number | null>(null, {
            validators: [Validators.min(0), Validators.pattern(/^\d+$/)],
        }),
    });

    protected isOwner = inject(AuthService).isAdmin;
    // Le champ du fond pour demain reste caché tant qu'on ne le demande pas
    keepOpen = signal(false);
    private keepTyped = toSignal(this.form.controls.keep.valueChanges, { initialValue: null });

    // Seulement pour sa caisse du jour, une fois le montant compté tapé
    canKeep = computed(() => {
        const typed = this.typed();
        return (
            this.target().sessionId === undefined &&
            this.edited() &&
            typed !== null &&
            Number(typed) > 0 &&
            this.form.controls.actualAmount.valid
        );
    });

    // Ce qui part chez le propriétaire ; null si le fond n'est pas demandé ou pas valable
    handOver = computed(() => {
        const keep = this.keepTyped();
        const typed = this.typed();
        if (!this.keepOpen() || !this.canKeep() || keep === null || typed === null) return null;
        return Number(typed) - Number(keep);
    });
    keepTooHigh = computed(() => (this.handOver() ?? 0) < 0);

    target = signal<CountTarget>({ expected: null });
    // La session renvoyée par le serveur : affichée comme résultat
    result = signal<CashSession | null>(null);
    saving = signal(false);
    error = signal<string | null>(null);
    // Écart connu avant d'enregistrer : la raison est obligatoire
    reasonMissing = signal(false);

    // Après le comptage : écart sans raison, on la demande tout de suite
    reasonControl = new FormControl("", { nonNullable: true, validators: [Validators.maxLength(300)] });
    askReason = computed(() => {
        const done = this.result();
        return !!done && done.difference !== null && done.difference !== 0 && !done.closing_note;
    });
    reasonSaved = signal(false);

    // L'écart ne s'affiche qu'une fois le montant saisi, pas sur le champ vide
    protected edited = signal(false);
    private typed = toSignal(this.form.controls.actualAmount.valueChanges, { initialValue: null });

    blind = computed(() => this.target().expected === null);

    // Écart prévu avant d'enregistrer, quand le solde attendu est connu
    difference = computed(() => {
        const expected = this.target().expected;
        const typed = this.typed();

        if (!this.edited() || expected === null || typed === null) return null;
        if (this.form.controls.actualAmount.invalid) return null;

        return Number(typed) - expected;
    });

    open(target: CountTarget) {
        this.target.set(target);
        this.result.set(null);
        this.reset();
        this.form.reset();
        this.dialog().nativeElement.showModal();
    }

    // Caisse déjà comptée avec un écart sans raison : la fenêtre s'ouvre sur la question
    openReason(session: CashSession) {
        this.target.set({ expected: session.theoretical_amount, sessionId: session.id });
        this.result.set(session);
        this.reset();
        this.dialog().nativeElement.showModal();
    }

    private reset() {
        this.saving.set(false);
        this.error.set(null);
        this.edited.set(false);
        this.reasonMissing.set(false);
        this.reasonSaved.set(false);
        this.reasonControl.reset();
        this.keepOpen.set(false);
    }

    close() {
        // Pendant l'envoi, la réponse doit arriver sur cette fenêtre ouverte
        if (this.saving()) return;
        this.dialog().nativeElement.close();
    }

    // Échap ferme un <dialog> sans passer par close()
    onCancel(event: Event) {
        if (this.saving()) event.preventDefault();
    }

    // Ne rien renvoyer ici : Angular annule le clic si le gestionnaire renvoie false
    onBackdropClick(event: MouseEvent) {
        if (event.target === this.dialog().nativeElement) {
            this.close();
        }
    }

    submit() {
        if (this.outbox.count() > 0) return;

        const { actualAmount, closingNote, keep } = this.form.getRawValue();

        if (this.form.invalid || actualAmount === null || this.keepTooHigh()) {
            this.form.markAllAsTouched();
            return;
        }

        // Fond pour demain : seulement s'il est demandé, et pour sa caisse du jour
        const keepForTomorrow = this.keepOpen() && this.canKeep() && keep !== null ? keep : null;

        // Montant exact : une raison tapée avant de corriger le montant ne doit pas partir
        const note = this.difference() === 0 ? "" : closingNote;

        // Écart connu : pas de comptage sans sa raison (à l'aveugle, elle est demandée juste après)
        if (this.difference() !== null && this.difference() !== 0 && !note.trim()) {
            this.reasonMissing.set(true);
            return;
        }

        this.saving.set(true);
        this.error.set(null);

        this.cash.count(actualAmount, note, this.target().sessionId, keepForTomorrow).subscribe({
            next: (session) => {
                this.saving.set(false);
                this.result.set(session);
                this.counted.emit();
            },
            error: (err: HttpErrorResponse) => {
                this.saving.set(false);

                // Attendu périmé à l'écran : le serveur voit un écart, on montre le champ de la raison
                if (err.error?.code === "REASON_REQUIRED" && Number.isFinite(err.error.difference)) {
                    this.target.update((target) => ({
                        ...target,
                        expected: actualAmount - err.error.difference,
                    }));
                    this.reasonMissing.set(true);
                    return;
                }

                this.error.set(err.error?.message ?? "Impossible d'enregistrer le comptage.");
            },
        });
    }

    saveReason() {
        const session = this.result();
        const note = this.reasonControl.value.trim();

        if (!session || this.saving()) return;
        if (!note) {
            this.reasonMissing.set(true);
            return;
        }

        this.saving.set(true);
        this.error.set(null);

        this.cash.addReason(session.id, note).subscribe({
            next: (updated) => {
                this.saving.set(false);
                this.result.set({ ...session, closing_note: updated.closing_note });
                this.reasonSaved.set(true);
                this.counted.emit();
            },
            error: (err: HttpErrorResponse) => {
                this.saving.set(false);
                this.error.set(err.error?.message ?? "Impossible d'enregistrer la raison.");
            },
        });
    }
}
