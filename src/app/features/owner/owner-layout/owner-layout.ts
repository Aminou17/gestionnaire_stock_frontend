import { Component, DestroyRef, ElementRef, computed, inject, viewChild } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { filter, map } from "rxjs";

import { PRODUCT_NAME } from "../../../core/brand";
import { AuthService } from "../../../core/auth/auth.service";
import { HelpService } from "../../../core/help/help.service";
import { SupportService } from "../../../core/support/support.service";
import { ThemeService } from "../../../core/theme/theme.service";
import { ReferralAdminService } from "../referral/referral-admin.service";
import { Avatar } from "../../../shared/avatar/avatar";
import { Icon } from "../../../shared/icon/icon";
import { IconName } from "../../../shared/icon/icons";
import { LogoutDialog } from "../../../shared/logout-dialog/logout-dialog";
import { Toast } from "../../../shared/toast/toast";

interface OwnerLink {
    path: string;
    label: string;
    icon: IconName;
    // Seule la page d'accueil doit être exacte, sinon elle resterait allumée partout
    exact?: boolean;
    // Sur téléphone, l'entrée passe dans la feuille "Plus"
    inMore?: boolean;
    // Sur ordinateur, l'entrée est rangée en bas du menu
    bottom?: boolean;
    // Couleur de l'icône dans la feuille "Plus" du téléphone
    tone?: "primary" | "success" | "violet" | "warning" | "neutral";
}

// Le propriétaire n'a pas de boutique : ni menu de la caisse, ni alertes de stock.
// Ordinateur : le même menu bleu nuit que les boutiques, Sécurité et Réglages en bas. Téléphone : quatre entrées en bas
// et un bouton "Plus" qui ouvre le reste dans une feuille, comme Shopify.
@Component({
    selector: "app-owner-layout",
    imports: [RouterOutlet, RouterLink, RouterLinkActive, Avatar, Icon, LogoutDialog, Toast],
    templateUrl: "./owner-layout.html",
    styleUrls: ["../owner-switch.css", "./owner-layout.css"],
})
export class OwnerLayout {
    protected auth = inject(AuthService);
    protected theme = inject(ThemeService);
    protected support = inject(SupportService);
    private help = inject(HelpService);
    protected referral = inject(ReferralAdminService);
    private router = inject(Router);

    private sheet = viewChild.required<ElementRef<HTMLElement>>("sheet");

    // Conversations des boutiques non lues, et demandes sans compte à traiter
    protected messagesBadge = computed(() => this.support.unread() + this.help.open());
    protected productName = PRODUCT_NAME;

    protected links: OwnerLink[] = [
        { path: "/owner", label: "Accueil", icon: "dashboard", exact: true },
        { path: "/owner/shops", label: "Boutiques", icon: "store" },
        { path: "/owner/subscriptions", label: "Abonnements", icon: "card" },
        { path: "/owner/support", label: "Messages", icon: "message" },
        {
            path: "/owner/referrers",
            label: "Partenaires",
            icon: "users",
            inMore: true,
            tone: "violet",
        },
        {
            path: "/owner/stats",
            label: "Statistiques",
            icon: "trending-up",
            inMore: true,
            tone: "primary",
        },
        {
            path: "/owner/security",
            label: "Sécurité",
            icon: "shield",
            inMore: true,
            bottom: true,
            tone: "success",
        },
        {
            path: "/owner/settings",
            label: "Réglages",
            icon: "settings",
            inMore: true,
            bottom: true,
            tone: "neutral",
        },
    ];

    protected firstBottomPath = this.links.find((link) => link.bottom)?.path;

    protected moreLinks = this.links.filter((link) => link.inMore);

    private url = toSignal(
        this.router.events.pipe(
            filter((event) => event instanceof NavigationEnd),
            map(() => this.router.url),
        ),
        { initialValue: this.router.url },
    );

    // "Plus" reste allumé quand on est sur une des pages qu'il contient
    protected moreActive = computed(() =>
        this.moreLinks.some((link) => this.url().startsWith(link.path)),
    );

    constructor() {
        // Les nouveaux messages des boutiques apparaissent sans recharger la page
        const refresh = () => {
            this.support.refreshUnread("owner");
            this.help.refreshOpen();
            this.referral.refreshOpenPayouts();
        };
        refresh();

        const timer = setInterval(refresh, 60_000);
        inject(DestroyRef).onDestroy(() => clearInterval(timer));
    }

    protected openMore() {
        this.sheet().nativeElement.showPopover?.();
    }

    protected closeMore() {
        this.sheet().nativeElement.hidePopover?.();
    }

    protected logout() {
        this.closeMore();
        this.auth.logoutAsked.set(true);
    }
}
