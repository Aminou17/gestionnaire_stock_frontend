import { Component, computed, inject } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { OwnerShopService } from "../owner-shop.service";

// Pourcentages de la marge proposés comme repères de tarif
const RATES = [1, 2, 3, 5];

const median = (values: number[]) => {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

// Repères pour fixer un prix : quelques pourcents de la marge mensuelle d'une boutique moyenne
@Component({
    selector: "app-price-hints",
    imports: [FcfaPipe, Icon],
    templateUrl: "./price-hints.html",
    styleUrl: "./price-hints.css",
})
export class PriceHints {
    private owner = inject(OwnerShopService);

    report = rxResource({ stream: () => this.owner.getMargins(30) });

    // La boutique du milieu, parmi celles qui ont dégagé une marge sur les 30 derniers jours
    monthlyMedian = computed(() => {
        if (!this.report.hasValue()) return 0;

        const margins = this.report
            .value()
            .rows.filter((row) => row.sales_count > 0 && row.margin > 0)
            .map((row) => row.margin);
        return Math.round(median(margins));
    });

    // 1 %, 2 %... de cette marge, arrondis à 100 F
    hints = computed(() =>
        RATES.map((rate) => ({
            rate,
            amount: Math.round((this.monthlyMedian() * rate) / 100 / 100) * 100,
        })),
    );
}
