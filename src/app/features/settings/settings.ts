import { Component, computed, inject } from "@angular/core";
import { RouterLink } from "@angular/router";

import { AuthService } from "../../core/auth/auth.service";
import { PRODUCT_NAME } from "../../core/brand";
import { ModuleAccess } from "../../core/modules/module-access";
import { ShopSettingsService } from "../../core/shop/shop-settings.service";
import { ThemeService } from "../../core/theme/theme.service";
import { InstallService } from "../../core/pwa/install.service";
import { PageHeader } from "../../layout/page-header/page-header";
import { Icon } from "../../shared/icon/icon";
import { Avatar } from "../../shared/avatar/avatar";
import { WhatsappContactLink } from "../../shared/whatsapp-contact-link/whatsapp-contact-link";
import { IconName } from "../../shared/icon/icons";

interface SettingsLink {
    path: string;
    icon: IconName;
    label: string;
    description: string;
    // Couleur de la pastille d'icône
    tone: string;
    adminOnly?: boolean;
}

interface SettingsGroup {
    title: string;
    links: SettingsLink[];
}

const GROUPS: SettingsGroup[] = [
    {
        title: "Mon commerce",
        links: [
            {
                path: "shop",
                tone: "#3b82f6",
                adminOnly: true,
                icon: "store",
                label: "Mon commerce",
                description: "Nom, logo, coordonnées et ticket",
            },
            {
                path: "sales",
                tone: "#6366f1",
                adminOnly: true,
                icon: "cart",
                label: "Ventes",
                description: "Numéros et remise",
            },
            {
                path: "cash",
                tone: "#10b981",
                adminOnly: true,
                icon: "banknote",
                label: "Caisse",
                description: "Règles du comptage",
            },
            {
                path: "stock",
                tone: "#f59e0b",
                adminOnly: true,
                icon: "package",
                label: "Stock",
                description: "Seuil d'alerte général",
            },
            {
                path: "alert-email",
                tone: "#0ea5e9",
                adminOnly: true,
                icon: "mail",
                label: "E-mail des alertes",
                description: "Résumé chaque matin",
            },
            {
                path: "export",
                tone: "#64748b",
                adminOnly: true,
                icon: "download",
                label: "Sauvegarde et export",
                description: "Produits, ventes et mouvements",
            },
        ],
    },
    {
        title: "Mon compte",
        links: [
            {
                path: "password",
                tone: "#ec4899",
                icon: "key",
                label: "Mot de passe",
                description: "Modifier votre mot de passe",
            },
            {
                path: "/subscription",
                tone: "#f97316",
                adminOnly: true,
                icon: "card",
                label: "Abonnement",
                description: "Votre formule",
            },
        ],
    },
];

@Component({
    selector: "app-settings",
    imports: [RouterLink, PageHeader, Icon, Avatar, WhatsappContactLink],
    templateUrl: "./settings.html",
    styleUrl: "./settings.css",
})
export class Settings {
    protected auth = inject(AuthService);
    protected theme = inject(ThemeService);

    protected productName = PRODUCT_NAME;
    protected pwa = inject(InstallService);

    private shopService = inject(ShopSettingsService);
    private access = inject(ModuleAccess);

    // État de l'accès, avec les mêmes mots que la page Abonnement
    accessLabel = computed(() => {
        const labels: Record<string, string> = {
            unlimited: "Sans limite",
            trial: "Essai",
            paid: "Payé",
            grace: "À renouveler",
            ended: "Terminé",
            suspended: "Suspendu",
        };
        const state = this.auth.access()?.state;
        return state ? labels[state] : null;
    });

    // L'employé ne voit que son compte
    groups = computed(() =>
        GROUPS.map((group) => ({
            ...group,
            links: group.links
                .filter(
                    (link) =>
                        (this.auth.isAdmin() || !link.adminOnly) &&
                        (this.shopService.subscriptionsEnabled() || link.path !== "/subscription"),
                )
                .map((link) => ({ ...link, locked: this.access.isLocked(link.path) })),
        })).filter((group) => group.links.length > 0),
    );

    logout() {
        this.auth.logoutAsked.set(true);
    }
}
