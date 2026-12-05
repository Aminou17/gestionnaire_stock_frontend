import { Component, ElementRef, inject, signal, viewChild } from "@angular/core";

import { NetworkService } from "../../../core/offline/network.service";
import { PendingSale, SaleOutboxService } from "../../../core/offline/sale-outbox.service";
import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { QuantityPipe } from "../../../shared/quantity/quantity.pipe";
import { lineAmount } from "../../../shared/quantity/quantity";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

// Ventes faites sans internet et pas encore reçues par le serveur, ouvertes depuis le bandeau
@Component({
    selector: "app-pending-sales-dialog",
    imports: [ShopDatePipe, Icon, FcfaPipe, QuantityPipe],
    templateUrl: "./pending-sales-dialog.html",
    styleUrls: ["../../../shared/dialog/dialog.css", "./pending-sales-dialog.css"],
})
export class PendingSalesDialog {
    protected outbox = inject(SaleOutboxService);
    protected network = inject(NetworkService);

    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");

    sending = signal(false);
    // Vente dont on confirme la suppression
    removing = signal<string | null>(null);

    open() {
        this.removing.set(null);
        this.dialog().nativeElement.showModal();
    }

    close() {
        this.dialog().nativeElement.close();
    }

    onBackdropClick(event: MouseEvent) {
        if (event.target === this.dialog().nativeElement) this.close();
    }

    protected statusLabel(sale: PendingSale) {
        switch (sale.status) {
            case "sending":
                return "Envoi…";
            case "error":
                return "À vérifier";
            default:
                return "En attente";
        }
    }

    async sendNow() {
        this.sending.set(true);
        await this.outbox.sync();
        this.sending.set(false);
    }

    async retry(sale: PendingSale) {
        await this.outbox.retry(sale.clientRef);
    }

    async confirmRemove(sale: PendingSale) {
        await this.outbox.remove(sale.clientRef);
        this.removing.set(null);
    }

    lineTotal(line: { quantity: number; unitPrice: number }) {
        return lineAmount(line.quantity, line.unitPrice);
    }
}
