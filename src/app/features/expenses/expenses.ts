import { formatDate } from "@angular/common";
import { Component, LOCALE_ID, computed, inject, linkedSignal, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { Router, RouterLink } from "@angular/router";
import { of } from "rxjs";

import { AuthService } from "../../core/auth/auth.service";
import { CashMovementPage, CashMovementRow } from "../../core/cash/cash.model";
import { CashMovementService } from "../../core/cash/cash-movement.service";
import { PeriodFilter, PeriodRange } from "../../shared/period-filter/period-filter";
import { EXPENSE_CATEGORIES, expenseCategory } from "../../core/cash/expense-look";
import { ExportFormat } from "../../core/export-format";
import { NetworkService } from "../../core/offline/network.service";
import { ExportMenu } from "../../shared/export-menu/export-menu";
import { PageHeader } from "../../layout/page-header/page-header";
import { EmptyState } from "../../shared/empty-state/empty-state";
import { Icon } from "../../shared/icon/icon";
import { MoneyToggle } from "../../shared/money/money-toggle";
import { NeedsNetwork } from "../../shared/needs-network/needs-network";
import { OfflineEmpty } from "../../shared/offline-empty/offline-empty";
import { Pagination, storedPageSize } from "../../shared/pagination/pagination";
import { FcfaPipe } from "../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../shared/pipes/shop-date.pipe";
import { UserAccount } from "../users/user.model";
import { UserService } from "../users/user.service";

type ActiveFilterKey = "period" | "person" | "category";

interface DayGroup {
    day: string;
    total: number;
    items: CashMovementRow[];
}

@Component({
    selector: "app-expenses",
    imports: [
        ShopDatePipe,
        RouterLink,
        PageHeader,
        Icon,
        FcfaPipe,
        MoneyToggle,
        Pagination,
        EmptyState,
        ExportMenu,
        NeedsNetwork,
        OfflineEmpty,
        PeriodFilter,
    ],
    templateUrl: "./expenses.html",
    styleUrl: "./expenses.css",
    host: { "(document:keydown.escape)": "filtersOpen.set(false)" },
})
export class Expenses {
    private movements = inject(CashMovementService);
    protected auth = inject(AuthService);
    private usersService = inject(UserService);
    private router = inject(Router);
    private locale = inject(LOCALE_ID);
    private network = inject(NetworkService);
    private periodFilter = viewChild.required<PeriodFilter>("period");

    protected offline = computed(() => !this.network.online());

    protected categories = EXPENSE_CATEGORIES;
    protected look = expenseCategory;

    // La fiche d'une dépense ramène ici
    protected backState = { backTo: "/expenses", backLabel: "Dépenses" };

    range = signal<PeriodRange>(this.initialRange());
    search = signal("");
    searchValue = signal("");
    private searchTimer?: ReturnType<typeof setTimeout>;
    category = signal<string | null>(null);
    person = signal("all");
    filtersOpen = signal(false);
    staff = rxResource({
        stream: () => this.auth.isAdmin() ? this.usersService.getUsers("active") : of([] as UserAccount[]),
    });
    employees = computed(() => (this.staff.hasValue() ? this.staff.value() : []).filter((user) => user.role === "manager"));
    personFilter = computed(() => {
        if (!this.auth.isAdmin()) return { userId: null, userRole: null };
        const selected = this.person();
        if (selected === "me") return { userId: this.auth.user()?.id ?? null, userRole: null };
        if (selected === "employees") return { userId: null, userRole: "manager" as const };
        const userId = Number(selected);
        return selected !== "all" && Number.isInteger(userId) ? { userId, userRole: null } : { userId: null, userRole: null };
    });
    page = signal(1);
    pageSize = storedPageSize("expenses");

    private initialRange(): PeriodRange {
        const today = new Date();
        const start = new Date(today);
        start.setDate(today.getDate() - 29);
        return {
            period: "month",
            from: formatDate(start, "yyyy-MM-dd", this.locale),
            to: formatDate(today, "yyyy-MM-dd", this.locale),
        };
    }

    summary = rxResource({
        params: () => ({
            ...this.range(),
            category: this.category(),
            search: this.search() || null,
            ...this.personFilter(),
        }),
        stream: ({ params }) => this.movements.getExpenseSummary(params),
    });

    expenses = rxResource({
        params: () => ({
            type: "EXPENSE" as const,
            from: this.range().from,
            to: this.range().to,
            category: this.category(),
            search: this.search() || null,
            ...this.personFilter(),
            page: this.page(),
            limit: this.pageSize(),
        }),
        stream: ({ params }) => this.movements.getMovements(params),
    });

    // Dernière réponse reçue : on la garde pendant le chargement de la suivante
    private last = linkedSignal<CashMovementPage | undefined, CashMovementPage | undefined>({
        source: () => (this.expenses.hasValue() ? this.expenses.value() : undefined),
        computation: (next, previous) => next ?? previous?.value,
    });

    list = computed(() => this.last()?.data ?? []);
    total = computed(() => this.last()?.pagination.total ?? 0);
    firstLoad = computed(() => this.expenses.isLoading() && !this.last());

    // Répartition par motif
    breakdown = computed(() => {
        if (!this.summary.hasValue()) return [];
        const { categories } = this.summary.value();
        return categories.map((row) => ({
            ...row,
            look: expenseCategory(row.category),
        }));
    });

    // Dépenses rangées par jour, comme un relevé de banque
    groups = computed<DayGroup[]>(() => {
        const groups: DayGroup[] = [];
        for (const item of this.list()) {
            const day = item.created_at.slice(0, 10);
            const group = groups.at(-1);
            // Une dépense annulée reste visible mais ne compte pas dans le total du jour
            const amount = item.cancelled ? 0 : item.amount;
            if (group?.day === day) {
                group.items.push(item);
                group.total += amount;
            } else {
                groups.push({ day, total: amount, items: [item] });
            }
        }
        return groups;
    });

    dayLabel(day: string) {
        const today = formatDate(new Date(), "yyyy-MM-dd", this.locale);
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);

        if (day === today) return "Aujourd'hui";
        if (day === formatDate(yesterday, "yyyy-MM-dd", this.locale)) return "Hier";
        return formatDate(day, "EEEE d MMMM", this.locale);
    }

    onSearch(value: string) {
        this.searchValue.set(value);
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => {
            this.search.set(value.trim());
            this.page.set(1);
        }, 300);
    }

    // Un second clic sur le motif choisi le retire
    selectCategory(value: string | null) {
        this.category.set(this.category() === value ? null : value);
        this.page.set(1);
    }

    setPerson(value: string) {
        this.person.set(value);
        this.page.set(1);
    }

    selectRange(range: PeriodRange) {
        this.range.set(range);
        this.page.set(1);
    }

    activeFilters = computed(() => {
        const filters: { key: ActiveFilterKey; label: string }[] = [];
        const range = this.range();
        if (range.period !== "month") {
            const label = range.period === "today" ? "Aujourd'hui"
                : range.period === "week" ? "7 derniers jours"
                    : range.period === "all" ? "Toutes les dates"
                        : range.period === "custom" && range.from && range.to
                            ? `${formatDate(range.from, "d MMM yyyy", this.locale)} – ${formatDate(range.to, "d MMM yyyy", this.locale)}`
                            : "Période personnalisée";
            filters.push({ key: "period", label });
        }
        if (this.auth.isAdmin() && this.person() !== "all") {
            const personLabel = this.person() === "me" ? "Mes dépenses"
                : this.person() === "employees" ? "Tous les employés"
                    : this.employees().find((user) => String(user.id) === this.person())?.name ?? "Employé";
            filters.push({ key: "person", label: personLabel });
        }
        if (this.category()) filters.push({ key: "category", label: this.look(this.category()!).short });
        return filters;
    });

    clearFilter(key: ActiveFilterKey) {
        if (key === "period") this.periodFilter().selectPeriod("all");
        if (key === "person") this.person.set("all");
        if (key === "category") this.category.set(null);
        this.page.set(1);
    }

    resetFilters() {
        clearTimeout(this.searchTimer);
        this.periodFilter().selectPeriod("month");
        this.search.set("");
        this.searchValue.set("");
        this.category.set(null);
        this.person.set("all");
        this.page.set(1);
    }

    // Part de chaque motif dans le total, pour la barre de couleurs
    share(total: number) {
        const all = this.summary.hasValue() ? this.summary.value().total : 0;
        return all > 0 ? (total / all) * 100 : 0;
    }

    exporting = signal(false);
    exportError = signal<string | null>(null);

    exportFile(format: ExportFormat) {
        this.exporting.set(true);
        this.exportError.set(null);

        this.movements
            .exportExpenses(
                {
                    from: this.range().from,
                    to: this.range().to,
                    category: this.category(),
                    search: this.search() || null,
                    ...this.personFilter(),
                },
                format,
            )
            .subscribe({
                next: (file) => {
                    this.exporting.set(false);
                    const url = URL.createObjectURL(file);
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = `depenses.${format}`;
                    link.click();
                    URL.revokeObjectURL(url);
                },
                error: () => {
                    this.exporting.set(false);
                    this.exportError.set("Impossible d'exporter les dépenses.");
                },
            });
    }

    openExpense(item: CashMovementRow) {
        this.router.navigate(["/expenses", item.id], { state: this.backState });
    }
}
