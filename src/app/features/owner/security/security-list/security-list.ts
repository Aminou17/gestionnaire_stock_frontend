import { HttpErrorResponse } from "@angular/common/http";
import {
    Component,
    DestroyRef,
    ElementRef,
    computed,
    inject,
    linkedSignal,
    signal,
    viewChild,
} from "@angular/core";
import { rxResource, takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";

import { Icon } from "../../../../shared/icon/icon";
import { Pagination, storedPageSize } from "../../../../shared/pagination/pagination";
import { PeriodFilter, PeriodRange } from "../../../../shared/period-filter/period-filter";
import { ShopDatePipe } from "../../../../shared/pipes/shop-date.pipe";
import { ToastService } from "../../../../shared/toast/toast.service";
import { accessAttempt, roleLabel } from "../../page-labels";
import { OwnerShopService } from "../../owner-shop.service";
import { eventLabel } from "../security-events";
import { NO_FILTERS, Page, SecurityEvent, SecurityFilters } from "../security.model";
import { SecurityService } from "../security.service";
import { SecurityRow, SecurityTable } from "../security-table/security-table";
import {
    FilterName,
    JOURNAL_TYPES,
    JournalType,
    journalType,
    looksLikeIp,
} from "./security-list.config";

type ChipKey = "type" | "shop" | "search" | "period";

// Le journal de sécurité : une seule liste, filtrée par type (connexions échouées, comptes bloqués,
// accès refusés...). Le type est dans l'adresse (?type=echecs) ; security-list.config.ts décrit chacun.
// Il se lit seulement : aucune action ici ne modifie ni n'efface un événement.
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
    private toast = inject(ToastService);
    private destroyRef = inject(DestroyRef);
    private router = inject(Router);
    private route = inject(ActivatedRoute);
    private periodFilter = viewChild(PeriodFilter);
    private detailDialog = viewChild.required<ElementRef<HTMLDialogElement>>("detailDialog");
    private searchTimer: ReturnType<typeof setTimeout> | undefined;

    types = JOURNAL_TYPES;
    type = signal<JournalType>(journalType(this.route.snapshot.queryParamMap.get("type")).value);
    config = computed(() => journalType(this.type()));

    // Texte tapé : une adresse IP ou un e-mail, reconnu tout seul
    search = signal("");
    filters = signal<SecurityFilters>(NO_FILTERS);
    page = signal(1);
    pageSize = storedPageSize("security");
    filtersOpen = signal(false);
    exporting = signal(false);
    exportError = signal<string | null>(null);
    unlocking = signal<number | null>(null);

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

    has = (name: FilterName) => this.config().filters.includes(name);

    // Filtres actifs, montrés en petites puces avec une croix (téléphone)
    activeFilters = computed(() => {
        const { shopId, from } = this.filters();
        const chips: { key: ChipKey; label: string }[] = [];

        if (this.type() !== "tout") chips.push({ key: "type", label: this.config().label });
        if (shopId !== null && this.has("shop")) {
            chips.push({ key: "shop", label: this.shopName(shopId) });
        }
        if (from && this.has("period")) chips.push({ key: "period", label: "Période" });
        return chips;
    });

    filtered = computed(
        () =>
            this.activeFilters().some((chip) => chip.key !== "type") ||
            this.filters().email !== "" ||
            this.filters().ip !== "",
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
        return "Impossible de charger le journal.";
    });

    roleLabel = roleLabel;

    constructor() {
        this.destroyRef.onDestroy(() => clearTimeout(this.searchTimer));
    }

    open(row: SecurityRow) {
        this.selected.set(row.raw as SecurityEvent);
        this.detailDialog().nativeElement.showModal();
    }

    close() {
        this.detailDialog().nativeElement.close();
    }

    eventLabel(event: SecurityEvent) {
        return eventLabel(event.action);
    }

    eventPath(event: SecurityEvent) {
        const method = event.details?.["method"];
        const path = event.details?.["path"];
        return typeof path === "string" ? accessAttempt(String(method ?? ""), path) : null;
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

    // On attend la fin de la frappe avant d'interroger le serveur
    onSearch(value: string) {
        this.search.set(value);
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => this.applySearch(value.trim()), 300);
    }

    // Une adresse IP touchée dans le tableau devient la recherche
    searchIp(ip: string) {
        clearTimeout(this.searchTimer);
        this.search.set(ip);
        this.applySearch(ip);
    }

    selectShop(value: string) {
        this.setFilter({ shopId: Number(value) || null });
    }

    selectRange(range: PeriodRange) {
        this.setFilter({ from: range.from, to: range.to });
    }

    clearFilter(key: ChipKey) {
        if (key === "type") this.selectType("tout");
        if (key === "shop") this.setFilter({ shopId: null });
        if (key === "search") this.searchIp("");
        if (key === "period") this.periodFilter()?.selectPeriod("all");
    }

    resetFilters() {
        clearTimeout(this.searchTimer);
        this.periodFilter()?.selectPeriod("all");
        this.search.set("");
        this.filters.set(NO_FILTERS);
        this.page.set(1);
    }

    unlock(row: SecurityRow) {
        if (!row.unlockId) return;
        this.unlocking.set(row.unlockId);

        this.security
            .unlock(row.unlockId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.unlocking.set(null);
                    this.toast.show(`${row.account} peut se reconnecter`);
                    this.list.reload();
                },
                error: (err: HttpErrorResponse) => {
                    this.unlocking.set(null);
                    this.toast.show(err.error?.message ?? "Impossible de débloquer ce compte.");
                    this.list.reload();
                },
            });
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
                    this.exportError.set("Impossible d'exporter le journal.");
                },
            });
    }

    private applySearch(text: string) {
        const ip = looksLikeIp(text);
        this.setFilter({ ip: ip ? text : "", email: ip ? "" : text });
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
        const searchIp = keeps("search") && params.type !== "bloques";

        return {
            filters: {
                shopId: keeps("shop") ? shopId : null,
                email: keeps("search") ? email : "",
                ip: searchIp ? ip : "",
                from: keeps("period") ? from : null,
                to: keeps("period") ? to : null,
            },
            extra: config.params,
            page: params.page,
            limit: params.limit,
        };
    }
}
