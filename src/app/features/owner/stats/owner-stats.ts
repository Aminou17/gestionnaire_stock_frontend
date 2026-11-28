import { Component, computed, inject, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { HealthPanel } from "../health-panel/health-panel";
import { MarginsPanel } from "../margins-panel/margins-panel";
import { OwnerShopService } from "../owner-shop.service";
import { UsagePanel } from "../usage-panel/usage-panel";

const PERIODS = [
    { days: 7, label: "7 jours" },
    { days: 30, label: "30 jours" },
    { days: 90, label: "90 jours" },
];

// Statistiques de toutes les boutiques : la santé sur 14 jours, puis la marge et l'activité sur une même période
@Component({
    selector: "app-owner-stats",
    imports: [PageHeader, Icon, HealthPanel, MarginsPanel, UsagePanel],
    templateUrl: "./owner-stats.html",
    styleUrl: "./owner-stats.css",
})
export class OwnerStats {
    private owner = inject(OwnerShopService);

    protected periods = PERIODS;
    days = signal(30);

    // L'activité a besoin de la liste des boutiques pour les nommer
    shops = rxResource({ stream: () => this.owner.getShops() });
    all = computed(() => (this.shops.hasValue() ? this.shops.value() : []));

    // Les démos ne sont dans aucun chiffre : seulement ce petit compteur, pour voir si l'essai sans compte convertit
    demos = rxResource({ stream: () => this.owner.getDemoStats() });
}
