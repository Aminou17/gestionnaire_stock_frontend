import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject } from "@angular/core";
import { RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";

import { PRODUCT_NAME } from "../../../core/brand";
import { ThemeService } from "../../../core/theme/theme.service";
import { Icon } from "../../../shared/icon/icon";
import { IconName } from "../../../shared/icon/icons";
import { Toast } from "../../../shared/toast/toast";
import { fullName } from "../../owner/referral/referral.model";
import { ReferrerAuthService } from "../referrer-auth.service";
import { ReferrerLogoutDialog } from "../logout-dialog/referrer-logout-dialog";

interface ReferrerLink {
    path: string;
    label: string;
    // Libellé court de la barre du bas, sur téléphone
    short: string;
    icon: IconName;
    exact?: boolean;
}

// Même cadre que l'espace propriétaire : menu à gauche sur ordinateur, cinq entrées en bas sur téléphone
@Component({
    selector: "app-referrer-layout",
    imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Toast, ReferrerLogoutDialog],
    templateUrl: "./referrer-layout.html",
    styleUrls: ["../../owner/owner-layout/owner-layout.css", "./referrer-layout.css"],
})
export class ReferrerLayout {
    protected auth = inject(ReferrerAuthService);
    protected theme = inject(ThemeService);
    protected productName = PRODUCT_NAME;
    protected fullName = fullName;

    protected links: ReferrerLink[] = [
        { path: "/referrer", label: "Accueil", short: "Accueil", icon: "dashboard", exact: true },
        { path: "/referrer/shops", label: "Entreprises recommandées", short: "Entreprises", icon: "store" },
        { path: "/referrer/earnings", label: "Mes gains", short: "Gains", icon: "trending-up" },
        { path: "/referrer/payouts", label: "Retraits", short: "Retraits", icon: "wallet" },
        { path: "/referrer/profile", label: "Mon profil", short: "Profil", icon: "user" },
    ];

    constructor() {
        // Le garde l'a souvent déjà lu ; sinon (réseau coupé à l'arrivée) on réessaie ici
        if (!this.auth.profile()) {
            this.auth.loadProfile().subscribe({ error: (_: HttpErrorResponse) => {} });
        }
    }
}
