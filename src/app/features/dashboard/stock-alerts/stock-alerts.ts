import { Component, computed, input, output } from "@angular/core";
import { RouterLink } from "@angular/router";

import { LowStockAlert } from "../../../core/stock/low-stock-alert.model";
import { QuantityPipe } from "../../../shared/quantity/quantity.pipe";

@Component({
    selector: "app-stock-alerts",
    imports: [QuantityPipe, RouterLink],
    templateUrl: "./stock-alerts.html",
    styleUrl: "./stock-alerts.css",
})
export class StockAlerts {
    alerts = input<LowStockAlert[]>([]);
    loading = input(false);
    error = input(false);
    notConfigured = input(false);
    // La page des alertes est réservée à l'admin : l'employé est envoyé vers les produits
    link = input("/alerts");
    retry = output();

    // Les plus urgents d'abord (déjà triés par le backend)
    visible = computed(() => this.alerts().slice(0, 5));

    // Un stock théorique négatif s'affiche comme 0
    stock(alert: LowStockAlert) {
        return Math.max(alert.theoretical_stock, 0);
    }
}
