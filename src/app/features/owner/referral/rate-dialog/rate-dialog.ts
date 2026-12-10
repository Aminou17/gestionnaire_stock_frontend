import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, computed, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Observable } from "rxjs";

import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { PasswordConfirm } from "../../password-confirm/password-confirm";

export interface RateQuestion<T> {
    title: string;
    text: string;
    rate: number;
    save: (rate: number, password: string) => Observable<T>;
}

// Exemple montré sous le champ : ce que touche le partenaire sur un abonnement de ce montant
const EXAMPLE_PAYMENT = 5000;

// Changer un taux de commission : le nouveau taux, l'exemple calculé, puis le mot de passe
@Component({
    selector: "app-rate-dialog",
    imports: [FormsModule, FcfaPipe, PasswordConfirm],
    templateUrl: "./rate-dialog.html",
    styleUrls: ["../../../../shared/dialog/dialog.css", "./rate-dialog.css"],
})
export class RateDialog {
    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");
    private passwordField = viewChild.required(PasswordConfirm);

    protected question = signal<RateQuestion<unknown> | null>(null);
    protected rate = signal<number | null>(null);
    protected password = signal("");
    protected busy = signal(false);
    protected error = signal<string | null>(null);
    protected example = EXAMPLE_PAYMENT;

    private resolve: ((result: unknown) => void) | null = null;

    protected valid = computed(() => {
        const rate = this.rate();
        return typeof rate === "number" && Number.isFinite(rate) && rate >= 0 && rate <= 100;
    });

    protected changed = computed(() => this.valid() && this.rate() !== this.question()?.rate);

    protected share = computed(() =>
        this.valid() ? Math.round((EXAMPLE_PAYMENT * (this.rate() ?? 0)) / 100) : 0,
    );

    open<T>(question: RateQuestion<T>): Promise<T | null> {
        this.question.set(question as RateQuestion<unknown>);
        this.rate.set(question.rate);
        this.error.set(null);
        this.passwordField().reset();
        this.dialog().nativeElement.showModal();

        return new Promise((resolve) => (this.resolve = resolve as (result: unknown) => void));
    }

    close() {
        if (this.busy()) return;
        this.finish(null);
    }

    onCancel(event: Event) {
        event.preventDefault();
        this.close();
    }

    submit() {
        const question = this.question();
        const rate = this.rate();
        if (!question) return;

        if (!this.valid() || rate === null) {
            this.error.set("Indiquez un taux entre 0 et 100.");
            return;
        }
        if (!this.password()) {
            this.error.set("Entrez votre mot de passe.");
            return;
        }

        this.busy.set(true);
        this.error.set(null);

        question.save(rate, this.password()).subscribe({
            next: (result) => {
                this.busy.set(false);
                this.finish(result ?? true);
            },
            error: (err: HttpErrorResponse) => {
                this.busy.set(false);
                this.error.set(err.error?.message ?? "Le taux n'a pas pu être enregistré.");
            },
        });
    }

    private finish(result: unknown) {
        const dialog = this.dialog().nativeElement;
        if (dialog.open) dialog.close();
        this.resolve?.(result);
        this.resolve = null;
    }
}
