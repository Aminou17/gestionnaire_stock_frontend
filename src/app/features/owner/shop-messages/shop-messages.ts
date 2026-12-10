import { NgClass } from "@angular/common";
import { Component, computed, inject, input } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { AnnouncementService } from "../../../core/announcements/announcement.service";
import { receiptStatus } from "../../../core/announcements/receipt-status";
import { Icon } from "../../../shared/icon/icon";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

// Fiche d'une boutique : la dernière annonce envoyée, avec son accusé, et un bouton pour écrire
@Component({
    selector: "app-shop-messages",
    imports: [ShopDatePipe, NgClass, RouterLink, Icon],
    templateUrl: "./shop-messages.html",
    styleUrl: "./shop-messages.css",
})
export class ShopMessages {
    private service = inject(AnnouncementService);

    shopId = input.required<number>();
    protected status = receiptStatus;

    history = rxResource({
        params: () => this.shopId(),
        stream: ({ params }) => this.service.getShopHistory(params),
    });

    // L'API renvoie le plus récent en premier
    last = computed(() => (this.history.hasValue() ? (this.history.value()[0] ?? null) : null));
}
