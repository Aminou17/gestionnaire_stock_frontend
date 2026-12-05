import { HttpErrorResponse } from "@angular/common/http";
import {
    Component,
    DestroyRef,
    computed,
    inject,
    linkedSignal,
    signal,
    ElementRef,
    viewChild,
} from "@angular/core";
import { rxResource, takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";

import { Icon } from "../../../../shared/icon/icon";
import { Pagination, storedPageSize } from "../../../../shared/pagination/pagination";
import { PeriodFilter, PeriodRange } from "../../../../shared/period-filter/period-filter";
import { accessAttempt, roleLabel } from "../../page-labels";
import { OwnerShopService } from "../../owner-shop.service";
import { NO_FILTERS, Page, SecurityEvent, SecurityFilters } from "../security.model";
import { SecurityService } from "../security.service";
import { SecurityRow, SecurityTable } from "../security-table/security-table";
import {
    EVENT_LABELS,
    FilterName,
    JOURNAL_TYPES,
    JournalType,
    journalType,
} from "./security-list.config";
import { ShopDatePipe } from "../../../../shared/pipes/shop-date.pipe";

// Le journal de sécurité : une seule liste, filtrée par type (connexions échouées, comptes bloqués,
// accès refusés...). Le type est dans l'adresse (?type=echecs) ; security-list.config.ts décrit chacun.
@Component({
    selector: "app-security-list",
    imports: [ShopDatePipe, RouterLink, Icon, Pagination, PeriodFilter, SecurityTable],
    templateUrl: "./security-list.html",
    styleUrls: ["../../../../shared/dialog/dialog.css", "./security-list.css"],
    host: { "(document:keydown.escape)": "filtersOpen.set(false)" },
})
export class SecurityList {
    private security = inject(SecurityService);
    private shopService = inject(OwnerShopService);
    private destroyRef = inject(DestroyRef);
    private periodFilter = viewChild(PeriodFilter);
    private detailDialog = viewChild.required<ElementRef<HTMLDialogElement>>("detailDialog");
    // Une minuterie par champ : taper dans l'un ne doit pas annuler la recherche de l'autre
    private emailTimer: ReturnType<typeof setTimeout> | undefined;
    private ipTimer: ReturnType<typeof setTimeout> | undefined;

    private router = inject(Router);
    private route = inject(ActivatedRoute);

    types = JOURNAL_TYPES;
    type = signal<JournalType>(journalType(this.route.snapshot.queryParamMap.get("type")).value);
    config = computed(() => journalType(this.type()));

    filters = signal<SecurityFilters>(NO_FILTERS);
    page = signal(1);
    pageSize = storedPageSize("security");
    filtersOpen = signal(false);
    exporting = signal(false);
    exportError = signal<string | null>(null);

    shops = rxResource({ stream: () => this.shopService.getShops() });

    list = rxResource({
        params: () => ({
            type: this.type(),
            filters: this.filters(),
            page: this.page(),
            limit: this.pageSize(),
        }),
        stream: ({ params }) =>
            this.security.getList<unknown>(journalType(params.type).path, this.query(params)),
    });

    // Dernier total connu : la pagination ne disparaît pas pendant le chargement de la page suivante
    total = linkedSignal<Page<unknown> | undefined, number>({
        source: () => (this.list.hasValue() ? this.list.value() : undefined),
        computation: (page, previous) => page?.pagination.total ?? previous?.value ?? 0,
    });

    rows = computed(() =>
        this.list.hasValue() ? this.config().toRows(this.list.value().data) : [],
    );

    selected = signal<SecurityEvent | null>(null);

    open(row: SecurityRow) {
        this.selected.set(row.raw as SecurityEvent);
        this.detailDialog().nativeElement.showModal();
    }

    close() {
        this.detailDialog().nativeElement.close();
    }

    eventLabel(event: SecurityEvent) {
        return EVENT_LABELS[event.action] ?? event.action;
    }

    eventPath(event: SecurityEvent) {
        const method = event.details?.["method"];
        const path = event.details?.["path"];
        return typeof path === "string" ? accessAttempt(String(method ?? ""), path) : null;
    }

    roleLabel = roleLabel;

    has = (name: FilterName) => this.config().filters.includes(name);

    // Filtres de la fenêtre (téléphone) : le type, la boutique, l'adresse IP et la période
    activeFilters = computed(() => {
        const { shopId, ip, from } = this.filters();
        const chips: { key: "type" | "shop" | "ip" | "period"; label: string }[] = [];

        if (this.type() !== "tout") chips.push({ key: "type", label: this.config().label });
        if (shopId !== null && this.has("shop")) {
            chips.push({ key: "shop", label: this.shopName(shopId) });
        }
        if (ip && this.has("ip")) chips.push({ key: "ip", label: ip });
        if (from && this.has("period")) chips.push({ key: "period", label: "Période" });
        return chips;
    });

    // La puce "Tous" est allumée quand rien ne restreint la liste
    showingAll = computed(() => this.activeFilters().length === 0);

    filtered = computed(
        () =>
            this.activeFilters().some((chip) => chip.key !== "type") || this.filters().email !== "",
    );

    emptyTitle = computed(() => {
        if (this.filtered()) return "Aucun résultat";
        return this.type() === "bloques" ? "Aucun compte bloqué" : "Rien à signaler";
    });

    emptyText = computed(() =>
        this.filtered()
            ? "Essayez d'autres filtres ou une autre période."
            : this.config().emptyText,
    );

    errorMessage = computed(() => {
        const err = this.list.error();
        if (err instanceof HttpErrorResponse && err.error?.message) return err.error.message;
        return "Impossible de charger la liste.";
    });

    constructor() {
        this.destroyRef.onDestroy(() => {
            clearTimeout(this.emailTimer);
            clearTimeout(this.ipTimer);
        });
    }

    // Le type choisi reste dans l'adresse : un retour arrière ou un lien partagé retrouve la même liste
    selectType(value: JournalType) {
        if (value === this.type()) return;
        this.type.set(value);
        this.page.set(1);
        this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { type: value === "tout" ? null : value },
            replaceUrl: true,
        });
    }

    showAll() {
        this.resetFilters();
        this.selectType("tout");
    }

    // On attend la fin de la frappe avant d'interroger le serveur
    onSearch(value: string) {
        clearTimeout(this.emailTimer);
        this.emailTimer = setTimeout(() => this.setFilter({ email: value.trim() }), 300);
    }

    selectShop(value: string) {
        this.setFilter({ shopId: Number(value) || null });
    }

    onIp(value: string) {
        clearTimeout(this.ipTimer);
        this.ipTimer = setTimeout(() => this.setFilter({ ip: value.trim() }), 300);
    }

    selectRange(range: PeriodRange) {
        this.setFilter({ from: range.from, to: range.to });
    }

    clearFilter(key: "type" | "shop" | "ip" | "period") {
        if (key === "type") this.selectType("tout");
        if (key === "shop") this.setFilter({ shopId: null });
        if (key === "ip") this.setFilter({ ip: "" });
        if (key === "period") this.periodFilter()?.selectPeriod("all");
    }

    resetFilters() {
        this.periodFilter()?.selectPeriod("all");
        this.filters.set(NO_FILTERS);
        this.page.set(1);
    }

    exportCsv() {
        this.exporting.set(true);
        this.exportError.set(null);

        const query = this.query({ type: this.type(), filters: this.filters() });
        this.security
            .getCsv(this.config().path, query)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (file) => {
                    this.exporting.set(false);
                    const url = URL.createObjectURL(file);
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = `${this.config().exportName}.csv`;
                    link.click();
                    setTimeout(() => URL.revokeObjectURL(url));
                },
                error: () => {
                    this.exporting.set(false);
                    this.exportError.set("Impossible d'exporter la liste.");
                },
            });
    }

    private setFilter(change: Partial<SecurityFilters>) {
        this.filters.update((current) => ({ ...current, ...change }));
        this.page.set(1);
    }

    private shopName(id: number) {
        const shop = this.shops.hasValue() ? this.shops.value().find((s) => s.id === id) : null;
        return shop?.name ?? "Boutique";
    }

    // Les filtres qu'une liste ne connaît pas ne partent pas (pas d'adresse IP pour les comptes bloqués)
    private query(params: {
        type: JournalType;
        filters: SecurityFilters;
        page?: number;
        limit?: number;
    }) {
        const config = journalType(params.type);
        const { shopId, email, ip, from, to } = params.filters;
        const keeps = (name: FilterName) => config.filters.includes(name);

        return {
            filters: {
                shopId: keeps("shop") ? shopId : null,
                email: keeps("email") ? email : "",
                ip: keeps("ip") ? ip : "",
                from: keeps("period") ? from : null,
                to: keeps("period") ? to : null,
            },
            extra: config.params,
            page: params.page,
            limit: params.limit,
        };
    }
}
