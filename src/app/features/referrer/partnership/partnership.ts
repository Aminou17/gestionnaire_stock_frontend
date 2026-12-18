import { Component, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";

import { PRODUCT_NAME } from "../../../core/brand";
import { Icon } from "../../../shared/icon/icon";
import { WhatsappContactLink } from "../../../shared/whatsapp-contact-link/whatsapp-contact-link";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ReferrerSignupStatus } from "../referrer-signup-status.service";

// Page publique du programme partenaire : le taux, les étapes, les conditions, puis l'inscription.
// Le taux et les règles viennent de l'API (réglage du propriétaire), rien n'est écrit en dur.
@Component({
    selector: "app-partnership",
    imports: [RouterLink, Icon, FcfaPipe, WhatsappContactLink],
    templateUrl: "./partnership.html",
    styleUrl: "./partnership.css",
})
export class Partnership {
    protected status = inject(ReferrerSignupStatus);
    protected menuOpen = signal(false);

    protected productName = PRODUCT_NAME;
    protected year = new Date().getFullYear();

    constructor() {
        // Le propriétaire a pu ouvrir ou fermer l'inscription depuis la dernière visite
        this.status.reload();
    }

    retry() {
        this.status.reload();
    }

    toggleMenu() {
        this.menuOpen.update((open) => !open);
    }

    closeMenu() {
        this.menuOpen.set(false);
    }
}
