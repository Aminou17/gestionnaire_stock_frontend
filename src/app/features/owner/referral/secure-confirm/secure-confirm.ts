import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, signal, viewChild } from "@angular/core";
import { Observable } from "rxjs";

import { PasswordConfirm } from "../../password-confirm/password-confirm";

export interface SecureQuestion<T> {
    title: string;
    text: string;
    confirmLabel: string;
    danger?: boolean;
    // Appelée avec le mot de passe ; en cas d'erreur, le message reste dans la fenêtre
    run: (password: string) => Observable<T>;
}

// Fenêtre de confirmation qui redemande le mot de passe, pour les actions sur l'argent ou un compte.
// ask() rend le résultat de l'appel, ou null si la personne annule.
@Component({
    selector: "app-secure-confirm",
    imports: [PasswordConfirm],
    templateUrl: "./secure-confirm.html",
    styleUrl: "../../../../shared/dialog/dialog.css",
})
export class SecureConfirm {
    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");
    private passwordField = viewChild.required(PasswordConfirm);

    protected question = signal<SecureQuestion<unknown> | null>(null);
    protected password = signal("");
    protected busy = signal(false);
    protected error = signal<string | null>(null);

    private resolve: ((result: unknown) => void) | null = null;

    ask<T>(question: SecureQuestion<T>): Promise<T | null> {
        this.question.set(question as SecureQuestion<unknown>);
        this.error.set(null);
        this.passwordField().reset();
        this.dialog().nativeElement.showModal();
        this.passwordField().focus();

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
        if (!question) return;

        if (!this.password()) {
            this.error.set("Entrez votre mot de passe.");
            return;
        }

        this.busy.set(true);
        this.error.set(null);

        question.run(this.password()).subscribe({
            next: (result) => {
                this.busy.set(false);
                this.finish(result ?? true);
            },
            error: (err: HttpErrorResponse) => {
                this.busy.set(false);
                this.error.set(err.error?.message ?? "L'action n'a pas pu aboutir. Réessayez.");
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
