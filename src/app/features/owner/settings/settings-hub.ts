import { Component, inject } from "@angular/core";
import { RouterLink } from "@angular/router";

import { AuthService } from "../../../core/auth/auth.service";
import { ThemeService } from "../../../core/theme/theme.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { IconName } from "../../../shared/icon/icons";
import { SubscriptionsSwitch } from "../subscriptions-switch/subscriptions-switch";

interface SettingsLink {
    path: string;
    icon: IconName;
    title: string;
    hint: string;
}

// Réglages du compte du propriétaire : une carte par sous-page, puis l'apparence et la déconnexion.
// Le paiement des abonnements s'ouvre ou se coupe ici ; les prix sont sur la page Abonnements
@Component({
    selector: "app-owner-settings",
    imports: [RouterLink, PageHeader, Icon, SubscriptionsSwitch],
    templateUrl: "./settings-hub.html",
    styleUrls: ["../owner-switch.css", "./settings-hub.css"],
})
export class OwnerSettings {
    protected auth = inject(AuthService);
    protected theme = inject(ThemeService);

    protected links: SettingsLink[] = [
        {
            path: "/owner/settings/account",
            icon: "key",
            title: "Mot de passe et double authentification",
            hint: "Protégez l'accès à l'espace propriétaire",
        },
        {
            path: "/owner/settings/mail",
            icon: "mail",
            title: "E-mails d'envoi",
            hint: "L'adresse Gmail qui envoie les messages",
        },
    ];
}
