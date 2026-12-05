import { Component, inject } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { AnnouncementService } from "../../../core/announcements/announcement.service";
import { EmptyState } from "../../../shared/empty-state/empty-state";
import { ReceiptTotals } from "./receipt-totals";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

// Les messages envoyés ou programmés par le propriétaire, avec leurs totaux.
// Affichée dans l'onglet "Envoyés" de la page Messages, qui porte le bouton "Nouvel envoi"
@Component({
    selector: "app-announcements",
    imports: [ShopDatePipe, RouterLink, EmptyState, ReceiptTotals],
    templateUrl: "./announcements.html",
    styleUrl: "./announcements.css",
})
export class Announcements {
    private service = inject(AnnouncementService);

    sent = rxResource({ stream: () => this.service.getSent() });
}
