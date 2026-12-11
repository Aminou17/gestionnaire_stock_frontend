import { Component, computed, effect, inject, input, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ToastService } from "../../../shared/toast/toast.service";
import { OwnedShop } from "../owned-shop.model";
import { OwnerShopService } from "../owner-shop.service";
import { Period } from "../period";
import { sameNameHints } from "../same-name";
import { ShopValueDetail } from "../shop-value/shop-value";
import {
    COST_MULTIPLE,
    MARGIN_RATE,
    MIN_PRICE,
    monthlyCosts,
    perMonth,
    sizeLabel,
    sizeOf,
    sizeOffers,
} from "../value";

// Taille et valeur des boutiques sur la période : formules proposées, puis une ligne par boutique
@Component({
    selector: "app-value-panel",
    imports: [FcfaPipe, RouterLink, ShopValueDetail],
    templateUrl: "./value-panel.html",
    styleUrl: "./value-panel.css",
})
export class ValuePanel {
    private owner = inject(OwnerShopService);
    private toast = inject(ToastService);

    period = input.required<Period>();
    // Liste des boutiques, pour distinguer celles qui portent le même nom
    shops = input<OwnedShop[]>([]);

    protected rule = { rate: MARGIN_RATE, multiple: COST_MULTIPLE, min: MIN_PRICE };

    report = rxResource({
        params: () => this.period(),
        stream: ({ params }) => this.owner.getValues(params),
    });
    pricing = rxResource({ stream: () => this.owner.getPricing() });

    // Coût de l'hébergement par mois : celui de l'API, remplacé dès que le propriétaire l'enregistre
    hostingCost = signal(0);
    costDraft = signal("");
    saving = signal(false);
    costError = signal<string | null>(null);

    constructor() {
        effect(() => {
            if (!this.report.hasValue()) return;
            const cost = this.report.value().hosting_cost;
            this.hostingCost.set(cost);
            this.costDraft.set(cost > 0 ? String(cost) : "");
        });
    }

    days = computed(() => (this.report.hasValue() ? this.report.value().days : 30));
    all = computed(() => (this.report.hasValue() ? this.report.value().rows : []));

    costs = computed(() => monthlyCosts(this.all(), this.hostingCost()));
    offers = computed(() => sizeOffers(this.all(), this.days(), this.costs()));

    // Boutiques qui ont vendu ou ouvert une page, de la plus grosse marge à la plus petite
    rows = computed(() => {
        const days = this.days();
        return this.all()
            .filter((row) => row.sales_count > 0 || row.page_views > 0)
            .map((row) => ({
                row,
                size: sizeLabel(sizeOf(row.sales_count, days)),
                revenue: perMonth(row.revenue, days),
                margin: perMonth(row.margin, days),
                credits: perMonth(row.credit_collected, days),
                cost: this.hostingCost() > 0 ? (this.costs().get(row.shop_id) ?? 0) : null,
            }))
            .sort((a, b) => b.margin - a.margin || a.row.name.localeCompare(b.row.name));
    });
    hints = computed(() => {
        const shown = new Set(this.rows().map((item) => item.row.shop_id));
        return sameNameHints(this.shops().filter((shop) => shown.has(shop.id)));
    });
    silent = computed(() => this.all().length - this.rows().length);

    // Prix actuels des deux formules au mois, pour comparer
    currentPrice = computed(() =>
        this.pricing.hasValue()
            ? {
                  solo: this.pricing.value().prices.solo.month,
                  boutique: this.pricing.value().prices.boutique.month,
              }
            : null,
    );

    saveCost() {
        const amount = Number(this.costDraft().replace(/\s/g, "") || 0);
        if (!Number.isInteger(amount) || amount < 0 || amount > 10_000_000) {
            this.costError.set("Indiquez un montant en francs, sans virgule.");
            return;
        }

        this.costError.set(null);
        this.saving.set(true);
        this.owner.setHostingCost(amount).subscribe({
            next: ({ hosting_cost }) => {
                this.saving.set(false);
                this.hostingCost.set(hosting_cost);
                this.toast.show("Coût de l'hébergement enregistré.");
            },
            error: () => {
                this.saving.set(false);
                this.costError.set("Impossible d'enregistrer le coût. Réessayez.");
            },
        });
    }
}
