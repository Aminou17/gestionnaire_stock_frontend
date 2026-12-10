import { Component, computed, inject, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";

import { PageHeader } from "../../../layout/page-header/page-header";
import { HealthPanel } from "../health-panel/health-panel";
import { OwnerShopService } from "../owner-shop.service";
import { lastPeriod } from "../period";
import { PeriodPicker } from "../period-picker/period-picker";
import { UsagePanel } from "../usage-panel/usage-panel";
import { ValuePanel } from "../value-panel/value-panel";
import { VisitorsPanel } from "../visitors-panel/visitors-panel";
import { StatsOverview } from "./stats-overview/stats-overview";

type Tab = "ensemble" | "visiteurs" | "sante" | "boutiques";
const TABS: Tab[] = ["ensemble", "visiteurs", "sante", "boutiques"];

// Statistiques de la plateforme en trois onglets : la vue d'ensemble (chiffres clés, graphique, classements),
// la santé des boutiques sur 14 jours, puis le détail par boutique (valeur, formules proposées, activité).
// L'onglet choisi est gardé dans l'adresse (?onglet=sante) ; une seule période pour les deux onglets qui en ont une.
@Component({
    selector: "app-owner-stats",
    imports: [
        PageHeader,
        HealthPanel,
        PeriodPicker,
        UsagePanel,
        ValuePanel,
        StatsOverview,
        VisitorsPanel,
    ],
    templateUrl: "./owner-stats.html",
    styleUrl: "./owner-stats.css",
})
export class OwnerStats {
    private owner = inject(OwnerShopService);
    private router = inject(Router);
    private route = inject(ActivatedRoute);

    tab = signal<Tab>(this.initialTab());
    period = signal(lastPeriod(30));

    // Les classements, la santé et l'activité ont besoin de la liste des boutiques pour les nommer
    shops = rxResource({ stream: () => this.owner.getShops() });
    all = computed(() => (this.shops.hasValue() ? this.shops.value() : []));

    private initialTab(): Tab {
        const wanted = this.route.snapshot.queryParamMap.get("onglet") as Tab;
        return TABS.includes(wanted) ? wanted : "ensemble";
    }

    setTab(tab: Tab) {
        this.tab.set(tab);
        void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { onglet: tab === "ensemble" ? null : tab },
            replaceUrl: true,
        });
    }
}
