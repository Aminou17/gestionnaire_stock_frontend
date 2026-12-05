import { Component, LOCALE_ID, computed, inject, linkedSignal, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { Router, RouterLink } from "@angular/router";

import { CashSession, CashSessionPage } from "../../../core/cash/cash.model";
import { CashSessionFilters, CashSessionService } from "../../../core/cash/cash-session.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { ExportFormat } from "../../../core/export-format";
import { getDayLabel } from "../../../shared/day-label";
import { ExportMenu } from "../../../shared/export-menu/export-menu";
import { PeriodFilter, PeriodRange } from "../../../shared/period-filter/period-filter";
import { Icon } from "../../../shared/icon/icon";
import { EmptyState } from "../../../shared/empty-state/empty-state";
import { Pagination, storedPageSize } from "../../../shared/pagination/pagination";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";
import { shopFormatDate } from "../../../shared/shop-time";

@Component({
    selector: "app-cash-sessions",
    imports: [
        RouterLink,
        ShopDatePipe,
        PageHeader,
        FcfaPipe,
        PeriodFilter,
        ExportMenu,
        Icon,
        Pagination,
        EmptyState,
    ],
    templateUrl: "./cash-sessions.html",
    styleUrl: "./cash-sessions.css",
})
export class CashSessions {
    private locale = inject(LOCALE_ID);
    private fcfa = new FcfaPipe();
    private cashService = inject(CashSessionService);
    private router = inject(Router);

    page = signal(1);
    pageSize = storedPageSize("cash-sessions");
    range = signal<PeriodRange>({ period: "all", from: null, to: null });
    status = signal<CashSessionFilters["status"]>(null);

    statusChips = [
        { label: "Toutes", value: null },
        { label: "Avec écart", value: "gap" },
        { label: "Non comptées", value: "uncounted" },
        { label: "En cours", value: "open" },
    ] as const;

    private filters = computed<CashSessionFilters>(() => ({
        from: this.range().from,
        to: this.range().to,
        status: this.status(),
    }));
    filtered = computed(() => this.range().period !== "all" || this.status() !== null);

    sessions = rxResource({
        params: () => ({ page: this.page(), size: this.pageSize(), filters: this.filters() }),
        stream: ({ params }) =>
            this.cashService.getSessions(params.page, params.size, params.filters),
    });

    selectRange(range: PeriodRange) {
        this.range.set(range);
        this.page.set(1);
    }

    selectStatus(value: CashSessionFilters["status"]) {
        this.status.set(value);
        this.page.set(1);
    }

    exporting = signal(false);
    exportError = signal<string | null>(null);

    exportFile(format: ExportFormat) {
        this.exporting.set(true);
        this.exportError.set(null);

        this.cashService.exportSessions(this.filters(), format).subscribe({
            next: (file) => {
                this.exporting.set(false);
                const url = URL.createObjectURL(file);
                const link = document.createElement("a");
                link.href = url;
                link.download = `historique-caisses.${format}`;
                link.click();
                URL.revokeObjectURL(url);
            },
            error: () => {
                this.exporting.set(false);
                this.exportError.set("Impossible d'exporter l'historique.");
            },
        });
    }

    // Dernière réponse reçue : on la garde pendant le chargement de la suivante
    last = linkedSignal<CashSessionPage | undefined, CashSessionPage | undefined>({
        source: () => (this.sessions.hasValue() ? this.sessions.value() : undefined),
        computation: (next, previous) => next ?? previous?.value,
    });

    list = computed(() => this.last()?.data ?? []);
    total = computed(() => this.last()?.pagination.total ?? 0);
    firstLoad = computed(() => this.sessions.isLoading() && !this.last());

    // Pastille d'état : écart du comptage, caisse en cours ou jamais comptée
    state(session: CashSession) {
        if (session.status === "OPEN") return { tone: "primary", label: "En cours" };
        if (session.status === "UNCOUNTED") return { tone: "warning", label: "Non comptée" };

        const gap = session.difference ?? 0;
        if (gap === 0) return { tone: "success", label: "Comptée" };

        const label = `Écart de ${this.fcfa.transform(gap, true)}`;
        return { tone: gap < 0 ? "danger" : "warning", label };
    }

    // Horaires : "08:00 - 18:30", ou "Ouverte à 08:00" tant qu'elle n'est pas comptée.
    // Comptée un autre jour : "15:25 - Hier 15:04", sinon la fin semblerait avant le début
    hours(session: CashSession) {
        const start = shopFormatDate(session.opened_at, "HH:mm", this.locale);
        const end = session.closed_at ? shopFormatDate(session.closed_at, "HH:mm", this.locale) : "";
        if (!session.closed_at) return `Ouverte à ${start}`;

        const opened = new Date(session.opened_at);
        const closed = new Date(session.closed_at);
        if (opened.toDateString() === closed.toDateString()) return `${start} - ${end}`;

        return `${start} - ${getDayLabel(closed, this.locale)} ${end}`;
    }

    // Une ligne : les horaires, puis le prénom de la personne qui a compté
    subtitle(session: CashSession) {
        const firstName = session.closed_by_name?.trim().split(/\s+/)[0];
        return firstName ? `${this.hours(session)} · ${firstName}` : this.hours(session);
    }

    openSession(session: CashSession) {
        this.router.navigate(["/cash/sessions", session.id]);
    }
}
