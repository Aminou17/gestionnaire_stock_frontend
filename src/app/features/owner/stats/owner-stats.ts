import { Component, computed, inject, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { HealthPanel } from "../health-panel/health-panel";
import { OwnerShopService } from "../owner-shop.service";
import { lastPeriod } from "../period";
import { PeriodPicker } from "../period-picker/period-picker";
import { UsagePanel } from "../usage-panel/usage-panel";
import { ValuePanel } from "../value-panel/value-panel";

// Statistiques de toutes les boutiques : la santé sur 14 jours, puis, sur une même période choisie au jour près,
// la taille et la valeur de chaque boutique (formules proposées) et son activité
@Component({
    selector: "app-owner-stats",
    imports: [PageHeader, Icon, HealthPanel, PeriodPicker, UsagePanel, ValuePanel],
    templateUrl: "./owner-stats.html",
    styleUrl: "./owner-stats.css",
})
export class OwnerStats {
    private owner = inject(OwnerShopService);

    period = signal(lastPeriod(30));

    // L'activité a besoin de la liste des boutiques pour les nommer
    shops = rxResource({ stream: () => this.owner.getShops() });
    all = computed(() => (this.shops.hasValue() ? this.shops.value() : []));

    // Les démos ne sont dans aucun chiffre : seulement ce petit compteur, pour voir si l'essai sans compte convertit
    demos = rxResource({ stream: () => this.owner.getDemoStats() });
}
