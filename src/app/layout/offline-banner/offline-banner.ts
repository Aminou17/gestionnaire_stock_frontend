import { Component, LOCALE_ID, computed, inject } from "@angular/core";

import { NetworkService } from "../../core/offline/network.service";
import { OfflineCopiesService } from "../../core/offline/offline-copies";
import { SaleOutboxService } from "../../core/offline/sale-outbox.service";
import { PendingSalesDialog } from "../../features/sales/pending-sales-dialog/pending-sales-dialog";
import { Icon } from "../../shared/icon/icon";
import { shopFormatDate } from "../../shared/shop-time";

// Bandeau discret en haut des pages : hors ligne (avec la date des données relues),
// ventes en attente d'envoi, ventes à vérifier, puis connexion revenue sur une page relue hors ligne
@Component({
    selector: "app-offline-banner",
    imports: [Icon, PendingSalesDialog],
    template: `
        @if (state(); as s) {
            <button
                type="button"
                class="bar"
                [attr.data-tone]="s.tone"
                role="status"
                (click)="s.tone === 'back' ? reload() : pending.open()"
            >
                <span class="dot" aria-hidden="true"></span>
                <span class="text">{{ s.text }}</span>
                @if (outbox.count() > 0) {
                    <span class="count">{{ outbox.count() }}</span>
                }
                <app-icon [name]="s.tone === 'back' ? 'refresh' : 'chevron-right'" [size]="16" />
            </button>
        }
        <app-pending-sales-dialog #pending />
    `,
    styleUrl: "./offline-banner.css",
})
export class OfflineBanner {
    private network = inject(NetworkService);
    private copies = inject(OfflineCopiesService);
    private locale = inject(LOCALE_ID);
    protected outbox = inject(SaleOutboxService);

    protected state = computed(() => {
        const count = this.outbox.count();
        const plural = count > 1 ? "s" : "";
        const copyAt = this.copies.shownAt();

        if (!this.network.online()) {
            // Page relue depuis l'appareil : la date dit de quand datent les chiffres
            if (copyAt) {
                return {
                    tone: "offline",
                    text: `Hors ligne · données du ${shopFormatDate(copyAt, "d MMM 'à' H 'h' mm", this.locale)}`,
                };
            }
            return {
                tone: "offline",
                text:
                    count > 0
                        ? `Hors ligne · ${count} vente${plural} gardée${plural} sur cet appareil`
                        : "Hors ligne · la vente continue sur cet appareil",
            };
        }
        if (this.outbox.needsAttention() > 0) {
            const n = this.outbox.needsAttention();
            return { tone: "error", text: `${n} vente${n > 1 ? "s" : ""} hors ligne à vérifier` };
        }
        if (count > 0) {
            return {
                tone: "sending",
                text: `Envoi de ${count} vente${plural} faite${plural} hors ligne…`,
            };
        }
        if (copyAt) {
            return { tone: "back", text: "Connexion revenue · Actualiser la page" };
        }
        return null;
    });

    // Les chiffres affichés datent de la copie : on recharge pour avoir ceux du serveur
    reload() {
        window.location.reload();
    }
}
