import { NgClass } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { Component, computed, inject, input, output, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { AnnouncementService } from "../../../../core/announcements/announcement.service";
import { receiptStatus } from "../../../../core/announcements/receipt-status";
import { BackLink } from "../../../../shared/back-link/back-link";
import { Icon } from "../../../../shared/icon/icon";
import { ShopDatePipe } from "../../../../shared/pipes/shop-date.pipe";
import { ACTION_LABELS } from "../action-labels";

// Une annonce dans la boîte de messages : le message tel que la boutique le voit,
// combien l'ont reçue, lue et y ont répondu, puis l'état de chaque boutique
@Component({
    selector: "app-announcement-detail",
    imports: [ShopDatePipe, NgClass, RouterLink, BackLink, Icon],
    templateUrl: "./announcement-detail.html",
    styleUrls: ["../../inbox/conversation.css", "./announcement-detail.css"],
})
export class AnnouncementDetail {
    private service = inject(AnnouncementService);

    id = input.required<number>();
    back = input.required<string>();

    // L'annonce programmée vient d'être annulée : elle disparaît de la liste
    cancelled = output<void>();

    protected status = receiptStatus;
    protected actionLabels = ACTION_LABELS;

    protected sent = rxResource({
        params: () => this.id(),
        stream: ({ params }) => this.service.getOne(params),
    });

    // Reçue, lue, avec réponse : le nombre de boutiques et la part sur le total
    protected steps = computed(() => {
        if (!this.sent.hasValue()) return [];
        const a = this.sent.value();
        const share = (value: number) => (a.total ? Math.round((value / a.total) * 100) : 0);

        return [
            { label: "Reçue", value: a.received, percent: share(a.received) },
            { label: "Lue", value: a.read, percent: share(a.read) },
            { label: "Réponses", value: a.replied, percent: share(a.replied) },
        ];
    });

    // L'annulation se confirme sur place, sans fenêtre
    protected confirming = signal(false);
    protected busy = signal(false);
    protected error = signal<string | null>(null);

    protected cancel() {
        this.busy.set(true);
        this.error.set(null);

        this.service.cancel(this.id()).subscribe({
            next: () => {
                this.busy.set(false);
                this.cancelled.emit();
            },
            error: (err: HttpErrorResponse) => {
                this.busy.set(false);
                this.confirming.set(false);
                this.error.set(err.error?.message ?? "L'annulation a échoué, réessayez.");
                this.sent.reload();
            },
        });
    }
}
