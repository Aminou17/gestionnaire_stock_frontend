import { HttpClient } from "@angular/common/http";
import { Component, computed, inject, input } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { API_URL } from "../../../core/api.config";
import { FormatPricePipe } from "../../../shared/quantity/format-price.pipe";
import { QuantityPipe } from "../../../shared/quantity/quantity.pipe";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";
import { Unit } from "../../../shared/quantity/quantity";

interface CostLine {
    order_id: number;
    received_at: string;
    quantity: number;
    purchase_price: number;
    cost_price: number;
    fees: number;
}

// Prix d'achat et prix de revient de chaque commande reçue, sur la fiche du produit (administrateur)
@Component({
    selector: "app-product-costs",
    imports: [FormatPricePipe, QuantityPipe, ShopDatePipe],
    templateUrl: "./product-costs.html",
    styleUrl: "./product-costs.css",
})
export class ProductCosts {
    private http = inject(HttpClient);

    productId = input.required<number>();
    unit = input.required<Unit>();
    purchaseSize = input.required<number>();
    // Revient moyen actuel, tel que la fiche le calcule
    current = input<number | null>(null);
    purchase = input<number | null>(null);

    costs = rxResource({
        params: () => this.productId(),
        stream: ({ params }) => this.http.get<CostLine[]>(`${API_URL}/products/${params}/costs`),
    });

    list = computed(() => (this.costs.hasValue() ? this.costs.value() : []));
}
