import { Component, computed, input } from "@angular/core";

import { SaleDetail, SalePayment, SaleReturn } from "../../../core/sales/sale.model";
import { formatTicketNumber } from "../../../core/sales/ticket-number";
import { ShopSettings } from "../../../core/shop/shop-settings.model";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { PriceLinePipe } from "../../../shared/quantity/price-line.pipe";
import { QuantityPipe } from "../../../shared/quantity/quantity.pipe";
import { articleCount, lineAmount } from "../../../shared/quantity/quantity";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

// Ticket de caisse d'une vente : affiché dans l'aperçu et imprimé à l'identique
@Component({
    selector: "app-sale-receipt",
    imports: [ShopDatePipe, FcfaPipe, PriceLinePipe, QuantityPipe],
    templateUrl: "./sale-receipt.html",
    styleUrl: "./sale-receipt.css",
})
export class SaleReceipt {
    sale = input.required<SaleDetail>();
    // Un retour d'articles : le ticket devient un ticket de retour, celui de la vente ne change pas
    returnRow = input<SaleReturn | null>(null);
    // null tant que les paramètres ne sont pas chargés : le nom par défaut suffit
    shop = input<ShopSettings | null>(null);

    // Préfixe des réglages de vente, vide tant qu'ils ne sont pas chargés
    ticketPrefix = input("");

    ticketNumber = computed(() => formatTicketNumber(this.sale().number, this.ticketPrefix()));

    // Reste à payer sur une vente validée avec acompte
    due = computed(() =>
        this.sale().status === "ACTIVE" ? this.sale().total - this.sale().paid_amount : 0,
    );

    // Monnaie rendue sur un paiement en espèces, 0 si le compte était juste
    changeOf(payment: SalePayment) {
        if (payment.payment_method !== "CASH" || payment.amount_received === null) return 0;
        return Math.max(0, payment.amount_received - payment.amount);
    }

    // Un produit mesuré compte pour 1 article
    itemsCount = computed(() =>
        this.sale().items.reduce((sum, item) => sum + articleCount(item.quantity, item.unit), 0),
    );
    subtotal = computed(() =>
        this.sale().items.reduce(
            (sum, item) => sum + lineAmount(item.quantity, item.reference_price),
            0,
        ),
    );
    discounts = computed(() =>
        this.sale().items.reduce(
            (sum, item) => sum + lineAmount(item.quantity, item.discount_amount),
            0,
        ),
    );

    lineTotal(item: { quantity: number; unit_price: number }) {
        return lineAmount(item.quantity, item.unit_price);
    }

    lineDiscount(item: { quantity: number; discount_amount: number }) {
        return lineAmount(item.quantity, item.discount_amount);
    }
}
