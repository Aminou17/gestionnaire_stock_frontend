import { DecimalPipe } from "@angular/common";
import { Component, computed, inject, input } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { OwnerShopService } from "../owner-shop.service";

// Marge de chaque boutique sur la période choisie dans la page Statistiques
@Component({
    selector: "app-margins-panel",
    imports: [DecimalPipe, FcfaPipe, RouterLink],
    templateUrl: "./margins-panel.html",
    styleUrl: "./margins-panel.css",
})
export class MarginsPanel {
    private owner = inject(OwnerShopService);

    days = input(30);

    report = rxResource({
        params: () => this.days(),
        stream: ({ params }) => this.owner.getMargins(params),
    });

    // Seulement les boutiques qui ont vendu sur la période
    rows = computed(() =>
        this.report.hasValue() ? this.report.value().rows.filter((row) => row.sales_count > 0) : [],
    );
}
