import { Component, ElementRef, signal, viewChild } from "@angular/core";

export interface ConfirmQuestion {
    title: string;
    text: string;
    confirmLabel: string;
}

// Petite fenêtre « Êtes-vous sûr ? » avant une action qu'on ne peut pas défaire
@Component({
    selector: "app-confirm-dialog",
    templateUrl: "./confirm-dialog.html",
    styleUrl: "../logout-dialog/logout-dialog.css",
})
export class ConfirmDialog {
    protected question = signal<ConfirmQuestion | null>(null);

    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("box");
    private resolve: ((ok: boolean) => void) | null = null;

    ask(question: ConfirmQuestion): Promise<boolean> {
        this.question.set(question);
        this.dialog().nativeElement.showModal();
        return new Promise((resolve) => (this.resolve = resolve));
    }

    answer(ok: boolean) {
        const dialog = this.dialog().nativeElement;
        if (dialog.open) dialog.close();
        this.resolve?.(ok);
        this.resolve = null;
    }

    onBackdrop(event: MouseEvent) {
        if (event.target === event.currentTarget) this.answer(false);
    }
}
