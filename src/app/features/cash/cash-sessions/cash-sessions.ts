import { Component, computed, inject, linkedSignal, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { Router, RouterLink } from "@angular/router";

import { CashSession, CashSessionPage } from "../../../core/cash/cash.model";
import { CashSessionFilters, CashSessionService } from "../../../core/cash/cash-session.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { ExportFormat } from "../../../core/export-format";
import { ExportMenu } from "../../../shared/export-menu/export-menu";
import { PeriodFilter, PeriodRange } from "../../../shared/period-filter/period-filter";
import { Icon } from "../../../shared/icon/icon";
import { IconName } from "../../../shared/icon/icons";
import { NeedsNetwork } from "../../../shared/needs-network/needs-network";
import { EmptyState } from "../../../shared/empty-state/empty-state";
import { Pagination, storedPageSize } from "../../../shared/pagination/pagination";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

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
        NeedsNetwork,
    ],
    templateUrl: "./cash-sessions.html",
    styleUrl: "./cash-sessions.css",
})
export class CashSessions {
    private fcfa = new FcfaPipe();
    private cashService = inject(CashSessionService);
    private router = inject(Router);

    page = signal(1);
    pageSize = storedPageSize("cash-sessions");
    range = signal<PeriodRange>({ period: "all", from: null, to: null });
    status = signal<CashSessionFilters["status"]>(null);
    filtersOpen = signal(false);
    private periodFilter = viewChild.required<PeriodFilter>("period");

    statusChips = [
        { label: "Toutes", value: null },
        { label: "Avec écart", value: "gap" },
        { label: "Pas comptées", value: "uncounted" },
        { label: "Aujourd'hui", value: "open" },
    ] as const;

    private filters = computed<CashSessionFilters>(() => ({
        from: this.range().from,
        to: this.range().to,
        status: this.status(),
    }));
    filtered = computed(() => this.range().period !== "all" || this.status() !== null);
    filterCount = computed(() => Number(this.range().period !== "all") + Number(this.status() !== null));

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

    resetFilters() {
        this.periodFilter().selectPeriod("all");
        this.status.set(null);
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

    // Pastille et icône d'état : une icône par état, la couleur dit s'il faut regarder
    // (en cours : horloge, comptée : coche, pas comptée : alerte, écart : portefeuille orange)
    state(session: CashSession): { tone: string; label: string; icon: IconName } {
        if (session.status === "OPEN") return { tone: "primary", label: "Pas encore comptée", icon: "clock" };
        if (session.status === "UNCOUNTED") return { tone: "danger", label: "Pas comptée", icon: "alert" };
        // Jour oublié, réglé par le comptage d'un jour suivant : son écart éventuel est sur ce jour-là
        if (session.counted_with_date) {
            const day = new Date(session.counted_with_date + "T12:00:00").toLocaleDateString("fr-FR", {
                day: "numeric",
                month: "short",
            });
            return { tone: "neutral", label: `Comptée avec le ${day}`, icon: "check" };
        }

        const gap = session.difference ?? 0;
        if (gap === 0) return { tone: "success", label: "Comptée", icon: "check" };

        // Mêmes mots que la liste des caisses du jour
        const label =
            gap < 0 ? `Manque ${this.fcfa.transform(-gap)}` : `En trop ${this.fcfa.transform(gap)}`;
        return { tone: "warning", label, icon: "wallet" };
    }

    // Le compté ; pour une caisse pas encore comptée, ce qui devrait être dans le tiroir
    amountOf(session: CashSession) {
        return session.actual_amount ?? session.current_amount ?? session.theoretical_amount ?? null;
    }

    openSession(session: CashSession) {
        this.router.navigate(["/cash/sessions", session.id]);
    }
}
