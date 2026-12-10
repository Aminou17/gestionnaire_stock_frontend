import { Component, ElementRef, effect, inject, viewChild } from "@angular/core";

import { ReferrerAuthService } from "../referrer-auth.service";

// Même fenêtre que pour les boutiques : on confirme avant de quitter l'espace partenaire
@Component({
    selector: "app-referrer-logout-dialog",
    templateUrl: "./referrer-logout-dialog.html",
    styleUrl: "../../../shared/logout-dialog/logout-dialog.css",
})
export class ReferrerLogoutDialog {
    protected auth = inject(ReferrerAuthService);

    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("box");

    constructor() {
        effect(() => {
            const dialog = this.dialog().nativeElement;
            if (this.auth.logoutAsked() && !dialog.open) dialog.showModal();
            else if (!this.auth.logoutAsked() && dialog.open) dialog.close();
        });
    }

    stay() {
        this.auth.logoutAsked.set(false);
    }

    onBackdrop(event: MouseEvent) {
        if (event.target === event.currentTarget) this.stay();
    }
}
