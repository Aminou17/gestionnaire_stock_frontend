import { Component, computed, inject, input } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { OwnedShop } from "../owned-shop.model";
import { OwnerShopService } from "../owner-shop.service";
import { sameNameHints } from "../same-name";
import { UsageBars } from "../usage-bars/usage-bars";
import { parseDay, Period, periodDays } from "../period";
import { byWeek, lastDays } from "../usage-days";

// Activité de chaque boutique sur la période : pages ouvertes par jour, et la part des vendeurs
@Component({
    selector: "app-usage-panel",
    imports: [RouterLink, UsageBars],
    templateUrl: "./usage-panel.html",
    styleUrl: "./usage-panel.css",
})
export class UsagePanel {
    private owner = inject(OwnerShopService);

    shops = input.required<OwnedShop[]>();
    period = input.required<Period>();
    days = computed(() => periodDays(this.period()));

    // Au-delà de 30 jours, une barre par semaine
    weekly = computed(() => this.days() > 30);

    report = rxResource({
        params: () => this.period(),
        stream: ({ params }) => this.owner.getUsage(params),
    });

    rows = computed(() => {
        if (!this.report.hasValue()) return [];
        const usage = this.report.value().rows;

        return this.shops()
            .filter((shop) => shop.status === "ACTIVE" && !shop.deleted_at)
            .map((shop) => {
                const mine = usage.filter((row) => row.shop_id === shop.id);
                const total = mine.reduce((sum, row) => sum + row.views, 0);
                const employees = mine.reduce((sum, row) => sum + (row.employee_views ?? 0), 0);
                const days = lastDays(mine, this.days(), parseDay(this.period().to));
                return { shop, total, employees, bars: this.weekly() ? byWeek(days) : days };
            })
            .sort((a, b) => b.total - a.total || a.shop.name.localeCompare(b.shop.name));
    });

    // Deux boutiques du même nom : la ville ou l'administrateur en dessous
    hints = computed(() => sameNameHints(this.active().map((row) => row.shop)));

    // Boutiques qui n'ont rien ouvert sur la période : elles ne s'affichent que dans le compte final
    active = computed(() => this.rows().filter((row) => row.total > 0));
    silent = computed(() => this.rows().length - this.active().length);
}
