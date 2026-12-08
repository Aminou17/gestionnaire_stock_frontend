import { NgTemplateOutlet, formatDate } from "@angular/common";
import { Component, LOCALE_ID, computed, inject, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { NetworkService } from "../../core/offline/network.service";
import { ReportService } from "../../core/reports/report.service";
import { PageHeader } from "../../layout/page-header/page-header";
import { EmptyState } from "../../shared/empty-state/empty-state";
import { Icon } from "../../shared/icon/icon";
import { MoneyToggle } from "../../shared/money/money-toggle";
import { OfflineEmpty } from "../../shared/offline-empty/offline-empty";
import { Period, validateRange } from "../../shared/period-filter/period-filter";
import { FcfaPipe } from "../../shared/pipes/fcfa.pipe";

const PERIOD_PILLS: { value: Period; label: string }[] = [
    { value: "today", label: "Aujourd'hui" },
    { value: "week", label: "7 jours" },
    { value: "month", label: "Ce mois" },
    { value: "all", label: "Tous" },
    { value: "custom", label: "Dates" },
];

@Component({
    selector: "app-admin-space",
    imports: [
        NgTemplateOutlet,
        RouterLink,
        PageHeader,
        EmptyState,
        MoneyToggle,
        FcfaPipe,
        OfflineEmpty,
        Icon,
    ],
    templateUrl: "./admin-space.html",
    styleUrl: "./admin-space.css",
})
export class AdminSpace {
    private reports = inject(ReportService);
    private locale = inject(LOCALE_ID);
    private network = inject(NetworkService);

    protected offline = computed(() => !this.network.online());

    periodPills = PERIOD_PILLS;
    today = this.daysAgo(0);

    period = signal<Period>("today");
    customFrom = signal(this.daysAgo(6));
    customTo = signal(this.today);
    customError = signal<string | null>(null);

    range = computed(() => {
        const period = this.period();

        if (period === "custom") return { from: this.customFrom(), to: this.customTo() };
        if (period === "all") return { from: "2000-01-01", to: this.today };
        if (period === "week") return { from: this.daysAgo(6), to: this.today };
        if (period === "month") {
            return { from: formatDate(new Date(), "yyyy-MM-01", this.locale), to: this.today };
        }
        return { from: this.today, to: this.today };
    });

    // Pas de requête tant que les dates choisies sont fausses
    balance = rxResource({
        params: () => (this.customError() ? undefined : { date: this.range().to, ...this.range() }),
        stream: ({ params }) => this.reports.getBalance(params),
    });

    data = computed(() => (this.balance.hasValue() ? this.balance.value() : null));
    loading = computed(() => this.balance.isLoading() && !this.data());
    failed = computed(() => this.balance.error() !== undefined && !this.data());

    // Le stock est compté à la fin de la période : actuel tant que la période va jusqu'à aujourd'hui
    stockLabel = computed(() => {
        const { to } = this.range();
        return to === this.today
            ? "Stock actuel"
            : `Stock au ${formatDate(to, "d MMM", this.locale)}`;
    });

    // Ce que représente le stock affiché sous le titre du stock
    stockNote = computed(() =>
        this.range().to === this.today
            ? null
            : "Quantités en boutique à cette date",
    );

    netSign = computed(() => Math.sign(this.data()?.netProfit ?? 0));

    // Rien de vendu, dépensé ni perdu : une phrase au lieu de lignes à 0 F
    nothingHappened = computed(() => {
        const data = this.data();
        return (
            !!data &&
            !data.sales?.revenue &&
            !data.expenses?.total &&
            !data.losses?.count
        );
    });

    // Le total depuis l'ouverture n'apporte rien quand la période est déjà « Tous »
    showAllTime = computed(() => {
        const owner = this.data()?.owner;
        return (
            this.period() !== "all" && !!owner && (owner.allTime.put > 0 || owner.allTime.taken > 0)
        );
    });

    selectPeriod(period: Period) {
        this.customError.set(null);
        this.period.set(period);

        if (period === "custom") this.checkCustomRange();
    }

    applyCustomRange(from: string, to: string) {
        this.customFrom.set(from);
        this.customTo.set(to);
        this.checkCustomRange();
    }

    private checkCustomRange() {
        this.customError.set(validateRange(this.customFrom(), this.customTo(), this.today));
    }

    private daysAgo(days: number) {
        const date = new Date();
        date.setDate(date.getDate() - days);
        return formatDate(date, "yyyy-MM-dd", this.locale);
    }
}
