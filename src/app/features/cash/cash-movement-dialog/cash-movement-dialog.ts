import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, computed, inject, output, signal, viewChild } from "@angular/core";
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";

import { ManualMovementType } from "../../../core/cash/cash.model";
import { CASH_REASONS } from "../../../core/cash/cash-reasons";
import { CashMovementService } from "../../../core/cash/cash-movement.service";
import { ToastService } from "../../../shared/toast/toast.service";
import { AmountInput } from "../../../shared/amount-input/amount-input";

const TEXTS: Record<
    ManualMovementType,
    { title: string; hint: string; button: string; example: string }
> = {
    DEPOSIT: {
        title: "Ajouter de l'argent",
        hint: "Argent mis dans le tiroir en plus des ventes, par exemple de la monnaie.",
        button: "Ajouter",
        example: "Ex : monnaie pour la journée",
    },
    EXPENSE: {
        title: "Enregistrer une dépense",
        hint: "Argent pris dans le tiroir pour payer quelque chose pour la boutique.",
        button: "Enregistrer la dépense",
        example: "Ex : taxi pour la livraison",
    },
    WITHDRAWAL: {
        title: "Retirer de l'argent",
        hint: "Argent sorti du tiroir sans dépense, par exemple pour le mettre en sécurité.",
        button: "Retirer",
        example: "Ex : dépôt à la banque",
    },
};

@Component({
    selector: "app-cash-movement-dialog",
    imports: [ReactiveFormsModule, AmountInput],
    templateUrl: "./cash-movement-dialog.html",
    styleUrl: "../../../shared/dialog/dialog.css",
})
export class CashMovementDialog {
    private toast = inject(ToastService);
    private movements = inject(CashMovementService);
    private fb = inject(NonNullableFormBuilder);

    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");

    saved = output();

    form = this.fb.group({
        amount: [null as number | null, [Validators.required, Validators.min(1)]],
        category: [""],
        reason: ["", Validators.maxLength(200)],
    });

    type = signal<ManualMovementType>("DEPOSIT");
    saving = signal(false);
    error = signal<string | null>(null);

    texts = computed(() => TEXTS[this.type()]);
    reasons = computed(() => CASH_REASONS[this.type()]);

    open(type: ManualMovementType) {
        this.type.set(type);
        this.saving.set(false);
        this.form.reset();
        this.error.set(null);
        this.dialog().nativeElement.showModal();
        this.dialog().nativeElement.querySelector("input")?.select();
    }

    close() {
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

    // Seul l'ajout d'argent exige une précision
    reasonRequired = computed(() => this.type() === "DEPOSIT");

    reasonMissing() {
        const control = this.form.controls.reason;
        return this.reasonRequired() && control.touched && !control.value.trim();
    }

    submit() {
        const { amount, category, reason } = this.form.getRawValue();

        if (this.form.invalid || amount === null || (this.reasonRequired() && !reason.trim())) {
            this.form.markAllAsTouched();
            return;
        }

        this.saving.set(true);
        this.error.set(null);

        this.movements.create(this.type(), amount, category, reason.trim()).subscribe({
            next: () => {
                this.saving.set(false);
                this.close();
                this.saved.emit();
                this.toast.show("Mouvement enregistré");
            },
            error: (err: HttpErrorResponse) => {
                this.saving.set(false);
                this.error.set(err.error?.message ?? "Impossible d'enregistrer le mouvement.");
            },
        });
    }
}
