import { Component, inject } from "@angular/core";
import { ActivatedRoute, RouterLink, RouterOutlet } from "@angular/router";

import { PRODUCT_NAME } from "../../../core/brand";
import { Icon } from "../../../shared/icon/icon";
import { WhatsappContactLink } from "../../../shared/whatsapp-contact-link/whatsapp-contact-link";
import { ReferrerSignupStatus } from "../../referrer/referrer-signup-status.service";
import { ThemeToggle } from "../../../shared/theme-toggle/theme-toggle";

@Component({
    selector: "app-auth-layout",
    imports: [RouterOutlet, RouterLink, Icon, ThemeToggle, WhatsappContactLink],
    templateUrl: "./auth-layout.html",
    styleUrl: "./auth-layout.css",
})
export class AuthLayout {
    year = new Date().getFullYear();
    productName = PRODUCT_NAME;

    // Pages du partenaire : la colonne de gauche parle du partenariat, pas du commerce
    readonly partner = inject(ActivatedRoute).snapshot.data["audience"] === "partner";
    private signupStatus = inject(ReferrerSignupStatus);

    // Taux choisi par le propriétaire, lu seulement sur les pages du partenaire
    rate() {
        if (!this.partner) return null;
        this.signupStatus.state();
        return this.signupStatus.rate();
    }
}
