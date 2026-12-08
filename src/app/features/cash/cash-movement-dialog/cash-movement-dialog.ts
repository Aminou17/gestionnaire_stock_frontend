import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, computed, inject, output, signal, viewChild } from "@angular/core";
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { toSignal } from "@angular/core/rxjs-interop";

import { ManualMovementType } from "../../../core/cash/cash.model";
import { CASH_REASONS } from "../../../core/cash/cash-reasons";
import { CashMovementService } from "../../../core/cash/cash-movement.service";
import { ToastService } from "../../../shared/toast/toast.service";
import { AuthService } from "../../../core/auth/auth.service";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { AmountInput } from "../../../shared/amount-input/amount-input";

const TEXTS: Record<
    ManualMovementType,
    { title: string; hint: string; button: string; example: string }
> = {
    DEPOSIT: {
        title: "Mettre de l'argent",
        hint: "Argent mis dans le tiroir en plus des ventes.",
        button: "Mettre l'argent",
        example: "Ex : monnaie pour la journée",
    },
    EXPENSE: {
        title: "Payer une dépense",
        hint: "Argent pris dans le tiroir pour payer quelque chose pour le commerce.",
        button: "Payer",
        example: "Ex : taxi pour la livraison",
    },
    WITHDRAWAL: {
        title: "Prendre de l'argent",
        hint: "Argent sorti du tiroir pour le propriétaire.",
        button: "Prendre l'argent",
        example: "Ex : recette du soir",
    },
};

// Caisse d'une autre personne dans laquelle l'admin prend l'argent
export interface MovementTarget {
    sessionId: number;
    name: string | null;
    // Argent dans ce tiroir : proposé comme montant
    available?: number;
}

@Component({
    selector: "app-cash-movement-dialog",
    imports: [ReactiveFormsModule, AmountInput, FcfaPipe],
    templateUrl: "./cash-movement-dialog.html",
    styleUrl: "../../../shared/dialog/dialog.css",
})
export class CashMovementDialog {
    private toast = inject(ToastService);
    private movements = inject(CashMovementService);
    private fb = inject(NonNullableFormBuilder);
    private auth = inject(AuthService);
    private fcfa = new FcfaPipe();
    protected isOwner = this.auth.isAdmin;

    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");

    saved = output();

    form = this.fb.group({
        amount: [null as number | null, [Validators.required, Validators.min(1)]],
        category: [""],
        reason: ["", Validators.maxLength(200)],
    });

    type = signal<ManualMovementType>("DEPOSIT");
    target = signal<MovementTarget | null>(null);
    // Argent dans son propre tiroir pour prendre de l'argent ; null à l'aveugle ou inconnu
    drawer = signal<number | null>(null);
    // Ce qu'on peut prendre au plus : son tiroir, ou la caisse de la personne choisie
    available = computed(() => {
        if (this.type() !== "WITHDRAWAL") return null;
        return this.target()?.available ?? (this.target() ? null : this.drawer());
    });
    // Montant tapé plus grand que le tiroir : refusé avant l'envoi
    private typedAmount = toSignal(this.form.controls.amount.valueChanges, { initialValue: null });
    tooMuch = computed(() => {
        const available = this.available();
        const amount = this.typedAmount();
        return available !== null && amount !== null && Number(amount) > available;
    });
    saving = signal(false);
    error = signal<string | null>(null);

    texts = computed(() => {
        const texts = TEXTS[this.type()];
        const target = this.target();
        if (target) {
            const who = target.name ?? "cette personne";
            const hint =
                target.available === undefined
                    ? `Argent pris dans la caisse de ${who}.`
                    : `Il y a ${this.fcfa.transform(target.available)} dans la caisse de ${who}.`;
            return { ...texts, hint };
        }
        if (this.type() === "WITHDRAWAL" && this.isOwner()) return { ...texts, hint: "Argent que vous prenez dans le tiroir." };
        return texts;
    });
    // Le propriétaire lit les motifs à la première personne (« Je le prends pour moi »)
    reasons = computed(() =>
        CASH_REASONS[this.type()].map((reason) => ({
            value: reason.value,
            label: this.auth.isAdmin() && reason.mine ? reason.mine : reason.label,
        })),
    );

    // Dépense plus grande que le tiroir : ce qui manque (null en comptage à l'aveugle), en attente d'accord
    shortfall = signal<{ missing: number | null } | null>(null);

    open(type: ManualMovementType, target: MovementTarget | null = null, drawer: number | null = null) {
        this.type.set(type);
        this.target.set(target);
        this.drawer.set(drawer === null ? null : Math.max(0, drawer));
        this.saving.set(false);
        this.form.reset();
        this.error.set(null);
        this.shortfall.set(null);
        this.categoryTouched.set(false);
        if (target?.available) this.form.controls.amount.setValue(target.available);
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

    // Dépense et argent mis : un choix d'un tap ; la précision n'est demandée que pour « Autre »
    private category = toSignal(this.form.controls.category.valueChanges, { initialValue: "" });
    categoryRequired = computed(() => this.reasons().length > 0);
    reasonRequired = computed(() => this.category() === "OTHER");
    categoryTouched = signal(false);

    pickCategory(value: string) {
        this.form.controls.category.setValue(value);
        this.categoryTouched.set(false);
        if (value !== "OTHER") this.form.controls.reason.setValue("");
    }

    categoryMissing() {
        return this.categoryRequired() && this.categoryTouched() && !this.category();
    }

    reasonMissing() {
        const control = this.form.controls.reason;
        return this.reasonRequired() && control.touched && !control.value.trim();
    }

    // coverShortfall : le propriétaire a accepté que le reste vienne de sa poche
    submit(coverShortfall = false) {
        const { amount, category, reason } = this.form.getRawValue();

        if (
            this.form.invalid ||
            amount === null ||
            this.tooMuch() ||
            (this.categoryRequired() && !category) ||
            (this.reasonRequired() && !reason.trim())
        ) {
            this.form.markAllAsTouched();
            this.categoryTouched.set(true);
            return;
        }

        this.saving.set(true);
        this.error.set(null);

        this.movements
            .create(
                this.type(),
                amount,
                category,
                reason.trim(),
                null,
                coverShortfall,
                true,
                this.target()?.sessionId,
            )
            .subscribe({
                next: () => {
                    this.saving.set(false);
                    this.shortfall.set(null);
                    this.close();
                    this.saved.emit();
                    this.toast.show("C'est enregistré");
                },
                error: (err: HttpErrorResponse) => {
                    this.saving.set(false);

                    // Pas assez dans le tiroir : le propriétaire peut payer le reste d'une dépense de sa poche
                    if (err.status === 409 && err.error?.code === "CASH_SHORT") {
                        const missing = Number.isInteger(err.error.missing)
                            ? err.error.missing
                            : null;
                        if (!this.isOwner()) {
                            this.error.set(
                                "Il n'y a pas assez dans le tiroir, demandez au propriétaire.",
                            );
                            return;
                        }
                        if (this.type() === "EXPENSE") {
                            this.shortfall.set({ missing });
                            return;
                        }
                        this.error.set(
                            missing === null
                                ? "Il n'y a pas assez d'argent dans le tiroir."
                                : `Il n'y a que ${this.fcfa.transform(amount - missing)} dans le tiroir.`,
                        );
                        return;
                    }

                    this.error.set(err.error?.message ?? "Impossible d'enregistrer.");
                },
            });
    }

    // Montant changé après le refus : la question ne vaut plus
    clearShortfall() {
        this.shortfall.set(null);
    }
}
