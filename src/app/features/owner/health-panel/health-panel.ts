import { Component, computed, inject, input, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { Icon } from "../../../shared/icon/icon";
import {
    HEALTH_COUNT_LABELS,
    HEALTH_LABELS,
    HEALTH_LEVELS,
    HEALTH_TONES,
    deviceInfo,
} from "../health";
import { OwnedShop, ShopHealth, ShopHealthLevel } from "../owned-shop.model";
import { OwnerShopService } from "../owner-shop.service";
import { sameNameHints } from "../same-name";

// Au-delà, "Voir les N autres"
const FIRST_ROWS = 8;
// Fonctions montrées sur une ligne, les plus utilisées d'abord
const MAX_FEATURES = 2;

// Santé de toutes les boutiques sur 14 jours : un résumé en pastilles, puis la liste, rouges d'abord
@Component({
    selector: "app-health-panel",
    imports: [RouterLink, Icon],
    templateUrl: "./health-panel.html",
    styleUrl: "./health-panel.css",
})
export class HealthPanel {
    private owner = inject(OwnerShopService);

    // Pour distinguer deux boutiques du même nom
    shops = input<OwnedShop[]>([]);

    protected labels = HEALTH_LABELS;
    protected tones = HEALTH_TONES;
    protected deviceInfo = deviceInfo;

    report = rxResource({ stream: () => this.owner.getHealth() });
    all = computed(() => (this.report.hasValue() ? this.report.value() : []));

    // Une pastille du résumé sert aussi de filtre ; null : toutes
    filter = signal<ShopHealthLevel | null>(null);
    showAll = signal(false);

    summary = computed(() =>
        HEALTH_LEVELS.map((level) => {
            const count = this.all().filter((shop) => shop.health === level).length;
            const [one, many] = HEALTH_COUNT_LABELS[level];
            return { level, count, label: `${count} ${count > 1 ? many : one}` };
        }).filter((item) => item.count > 0),
    );

    // La liste arrive déjà triée par l'API : rouges, orange, nouvelles, vertes
    filtered = computed(() => {
        const level = this.filter();
        return level ? this.all().filter((shop) => shop.health === level) : this.all();
    });

    visible = computed(() =>
        this.showAll() ? this.filtered() : this.filtered().slice(0, FIRST_ROWS),
    );
    hidden = computed(() => this.filtered().length - this.visible().length);

    hints = computed(() => sameNameHints(this.shops()));

    toggle(level: ShopHealthLevel) {
        this.filter.set(this.filter() === level ? null : level);
        this.showAll.set(false);
    }

    // Les fonctions qui ont servi, les plus utilisées d'abord
    topFeatures(shop: ShopHealth) {
        const used = shop.features.filter((f) => f.used).sort((a, b) => b.days - a.days);
        return {
            shown: used.slice(0, MAX_FEATURES),
            more: Math.max(0, used.length - MAX_FEATURES),
        };
    }
}
