import { Component, computed, input } from "@angular/core";

import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ShopValue } from "../owned-shop.model";
import { perMonth, readableBytes, sizeLabel, sizeOf } from "../value";

// Fiche chiffrée d'une boutique : sa taille, ce que l'application lui apporte, ce qu'elle coûte.
// Sert dans la page Statistiques (ligne dépliée) et dans l'activité de la boutique.
@Component({
    selector: "app-shop-value",
    imports: [FcfaPipe],
    templateUrl: "./shop-value.html",
    styleUrl: "./shop-value.css",
})
export class ShopValueDetail {
    row = input.required<ShopValue>();
    days = input.required<number>();
    // Part de l'hébergement par mois ; null quand le coût de l'hébergement n'est pas indiqué
    cost = input<number | null>(null);

    protected bytes = readableBytes;

    size = computed(() => sizeLabel(sizeOf(this.row().sales_count, this.days())));
    // "6,2" : une décimale, à la française
    salesPerDay = computed(() =>
        (this.row().sales_count / this.days()).toLocaleString("fr-FR", {
            maximumFractionDigits: 1,
        }),
    );
    month = (amount: number) => perMonth(amount, this.days());
}
