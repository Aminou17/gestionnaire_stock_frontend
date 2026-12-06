import { Component, ResourceRef, computed, input } from "@angular/core";
import { RouterLink } from "@angular/router";

import { FormatPricePipe } from "../../../shared/quantity/format-price.pipe";
import { QuantityPipe } from "../../../shared/quantity/quantity.pipe";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";
import { Unit } from "../../../shared/quantity/quantity";

export interface CostLine {
    order_id: number;
    received_at: string;
    quantity: number;
    purchase_price: number;
    cost_price: number;
    fees: number;
}

// Historique des achats d'un produit, replié par défaut, sur la fiche (administrateur)
@Component({
    selector: "app-product-costs",
    imports: [FormatPricePipe, QuantityPipe, RouterLink, ShopDatePipe],
    templateUrl: "./product-costs.html",
    styleUrl: "./product-costs.css",
})
export class ProductCosts {
    unit = input.required<Unit>();
    purchaseSize = input.required<number>();
    // Chargé par la fiche, qui s'en sert aussi pour son alerte
    costs = input.required<ResourceRef<CostLine[] | undefined>>();

    list = computed(() => (this.costs().hasValue() ? this.costs().value() : []));
}
