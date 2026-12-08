import { DecimalPipe } from "@angular/common";
import { Component, computed, inject, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { ActivatedRoute } from "@angular/router";

import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { OwnerShopService } from "../owner-shop.service";
import { OPENABLE_PAGES, pageLabel, pageSection } from "../page-labels";
import { lastPeriod, parseDay, periodDays } from "../period";
import { PeriodPicker } from "../period-picker/period-picker";
import { ShopValueDetail } from "../shop-value/shop-value";
import { UsageBars } from "../usage-bars/usage-bars";
import { lastDays } from "../usage-days";
import { monthlyCosts } from "../value";

// Page de collecte d'infos d'une boutique : ce que son équipe ouvre, jour après jour, et ce qu'elle n'utilise jamais
@Component({
    selector: "app-shop-activity",
    imports: [DecimalPipe, FcfaPipe, Icon, PageHeader, PeriodPicker, ShopValueDetail, UsageBars],
    templateUrl: "./shop-activity.html",
    styleUrls: ["../owner-kpis.css", "./shop-activity.css"],
})
export class ShopActivity {
    private owner = inject(OwnerShopService);

    protected id = Number(inject(ActivatedRoute).snapshot.paramMap.get("id"));
    protected backLink = `/owner/shops/${this.id}`;
    protected label = pageLabel;

    period = signal(lastPeriod(30));
    days = computed(() => periodDays(this.period()));

    shop = rxResource({
        params: () => (this.id > 0 ? this.id : undefined),
        stream: ({ params }) => this.owner.getShop(params),
    });
    usage = rxResource({
        params: () => (this.id > 0 ? this.period() : undefined),
        stream: ({ params }) => this.owner.getShopUsage(this.id, params),
    });
    margins = rxResource({
        params: () => this.period(),
        stream: ({ params }) => this.owner.getMargins(params),
    });
    // Taille, apport et coût : la liste de toutes les boutiques sert à calculer sa part de l'hébergement
    values = rxResource({
        params: () => (this.id > 0 ? this.period() : undefined),
        stream: ({ params }) => this.owner.getValues(params),
    });

    bars = computed(() =>
        lastDays(
            this.usage.hasValue() ? this.usage.value().daily : [],
            this.days(),
            parseDay(this.period().to),
        ),
    );
    total = computed(() => this.bars().reduce((sum, bar) => sum + bar.views, 0));
    activeDays = computed(() => this.bars().filter((bar) => bar.views > 0).length);
    pages = computed(() => (this.usage.hasValue() ? this.usage.value().pages : []));

    // Part des pages ouvertes par les vendeurs, en pourcentage
    employeeShare = computed(() => {
        const total = this.total();
        if (total === 0) return null;
        const employees = this.pages().reduce((sum, page) => sum + (page.employee_views ?? 0), 0);
        return Math.round((employees / total) * 100);
    });

    topPage = computed(() => this.pages()[0] ?? null);
    maxViews = computed(() => Math.max(1, ...this.pages().map((page) => page.views)));

    // Pages regroupées par rubrique, de la plus utilisée à la moins utilisée
    sections = computed(() => {
        const totals = new Map<string, number>();
        for (const page of this.pages()) {
            const name = pageSection(page.page);
            totals.set(name, (totals.get(name) ?? 0) + page.views);
        }
        const max = Math.max(1, ...totals.values());
        return [...totals.entries()]
            .map(([name, views]) => ({ name, views, width: (views / max) * 100 }))
            .sort((a, b) => b.views - a.views);
    });

    // Pages jamais ouvertes sur la période : de quoi savoir ce qui ne sert pas
    neverOpened = computed(() => {
        const opened = new Set(this.pages().map((page) => page.page));
        return OPENABLE_PAGES.filter((page) => !opened.has(page)).map((page) => pageLabel(page));
    });

    margin = computed(() =>
        this.margins.hasValue()
            ? (this.margins.value().rows.find((row) => row.shop_id === this.id) ?? null)
            : null,
    );

    value = computed(() =>
        this.values.hasValue()
            ? (this.values.value().rows.find((row) => row.shop_id === this.id) ?? null)
            : null,
    );

    // Sa part de l'hébergement par mois ; null tant que le coût de l'hébergement n'est pas indiqué
    cost = computed(() => {
        if (!this.values.hasValue() || this.values.value().hosting_cost <= 0) return null;
        const report = this.values.value();
        return monthlyCosts(report.rows, report.hosting_cost).get(this.id) ?? null;
    });
}
