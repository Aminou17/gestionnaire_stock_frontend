import { Component, computed, inject, input } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { Icon } from "../../../shared/icon/icon";
import {
    HEALTH_LABELS,
    HEALTH_TONES,
    deviceInfo,
    healthReason,
    lastDays,
    usageSentence,
} from "../health";
import { OwnerShopService } from "../owner-shop.service";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

// Carte "Santé" de la fiche d'une boutique : usage sur 14 jours, démarrage, fonctions utilisées.
// Seulement des comptes et des dates, jamais le détail des ventes ou des clients.
@Component({
    selector: "app-shop-health",
    imports: [ShopDatePipe, Icon],
    templateUrl: "./shop-health.html",
    styleUrl: "./shop-health.css",
})
export class ShopHealthCard {
    private owner = inject(OwnerShopService);

    shopId = input.required<number>();

    protected labels = HEALTH_LABELS;
    protected tones = HEALTH_TONES;

    health = rxResource({
        params: () => this.shopId(),
        stream: ({ params }) => this.owner.getShopHealth(params),
    });

    sentence = computed(() =>
        this.health.hasValue() ? usageSentence(this.health.value().days_used_14) : "",
    );
    reason = computed(() => (this.health.hasValue() ? healthReason(this.health.value()) : null));
    device = computed(() =>
        this.health.hasValue() ? deviceInfo(this.health.value().device) : null,
    );
    days = computed(() =>
        this.health.hasValue() ? lastDays(this.health.value().active_days) : [],
    );

    // Les quatre étapes d'une boutique qui démarre bien
    steps = computed(() => {
        if (!this.health.hasValue()) return [];
        const { startup } = this.health.value();

        return [
            { label: "Appli installée", done: startup.installed, value: null, date: null },
            {
                label: "Produits ajoutés",
                done: startup.products > 0,
                value: startup.products,
                date: null,
            },
            {
                label: "Employés actifs",
                done: startup.active_employees > 0,
                value: startup.active_employees,
                date: null,
            },
            {
                label: "Première vente",
                done: startup.first_sale_at !== null,
                value: null,
                date: startup.first_sale_at,
            },
        ];
    });
    stepsDone = computed(() => this.steps().filter((step) => step.done).length);
}
