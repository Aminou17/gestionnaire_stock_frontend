import { Component, computed, inject, linkedSignal, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { Router, RouterLink } from "@angular/router";

import { AuthService } from "../../core/auth/auth.service";
import { NetworkService } from "../../core/offline/network.service";
import {
    PurchaseOrderPage,
    PurchaseOrderStatus,
    PurchaseOrderSummary,
    STATUS_BADGES,
    STATUS_LABELS,
} from "../../core/stock/purchase-order.model";
import { PurchaseOrderService } from "../../core/stock/purchase-order.service";
import { PageHeader } from "../../layout/page-header/page-header";
import { EmptyState } from "../../shared/empty-state/empty-state";
import { Icon } from "../../shared/icon/icon";
import { OfflineEmpty } from "../../shared/offline-empty/offline-empty";
import { NeedsNetwork } from "../../shared/needs-network/needs-network";
import { Pagination, storedPageSize } from "../../shared/pagination/pagination";
import { FcfaPipe } from "../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../shared/pipes/shop-date.pipe";

type Period = "ALL" | "TODAY" | "WEEK" | "MONTH";

const dayText = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

// Début de la période choisie, à l'heure de l'appareil
const periodStart = (period: Period): string | null => {
    const day = new Date();
    if (period === "ALL") return null;
    if (period === "WEEK") day.setDate(day.getDate() - 6);
    if (period === "MONTH") day.setDate(1);
    return dayText(day);
};

type Filter = PurchaseOrderStatus | "ALL";

@Component({
    selector: "app-purchase-orders",
    imports: [
        RouterLink,
        NeedsNetwork,
        PageHeader,
        Icon,
        EmptyState,
        Pagination,
        OfflineEmpty,
        FcfaPipe,
        ShopDatePipe,
    ],
    templateUrl: "./purchase-orders.html",
    styleUrl: "./purchase-orders.css",
})
export class PurchaseOrders {
    private orderService = inject(PurchaseOrderService);
    private network = inject(NetworkService);
    private router = inject(Router);
    protected offline = computed(() => !this.network.online());
    protected isAdmin = inject(AuthService).isAdmin;

    protected labels = STATUS_LABELS;
    protected badges = STATUS_BADGES;
    protected filters: { id: Filter; label: string }[] = [
        { id: "ALL", label: "Toutes" },
        { id: "PENDING", label: "En attente" },
        { id: "PARTIAL", label: "Reçues en partie" },
        { id: "RECEIVED", label: "Reçues" },
        { id: "CANCELLED", label: "Annulées" },
    ];

    protected periods: { id: Period; label: string }[] = [
        { id: "ALL", label: "Toutes les dates" },
        { id: "TODAY", label: "Aujourd'hui" },
        { id: "WEEK", label: "7 derniers jours" },
        { id: "MONTH", label: "Ce mois-ci" },
    ];

    filter = signal<Filter>("ALL");
    period = signal<Period>("ALL");
    activeCount = computed(
        () => (this.filter() !== "ALL" ? 1 : 0) + (this.period() !== "ALL" ? 1 : 0),
    );
    menuOpen = signal(false);
    // Libellé du bouton quand un seul filtre est actif
    currentLabel = computed(() =>
        this.filter() !== "ALL"
            ? this.filters.find((f) => f.id === this.filter())?.label
            : this.periods.find((p) => p.id === this.period())?.label,
    );
    page = signal(1);
    pageSize = storedPageSize("purchase-orders");

    orders = rxResource({
        params: () => ({
            status: this.filter() === "ALL" ? null : (this.filter() as PurchaseOrderStatus),
            from: periodStart(this.period()),
            page: this.page(),
            limit: this.pageSize(),
        }),
        stream: ({ params }) => this.orderService.getOrders(params),
    });

    // Dernière réponse reçue : on la garde pendant le chargement de la suivante
    last = linkedSignal<PurchaseOrderPage | undefined, PurchaseOrderPage | undefined>({
        source: () => (this.orders.hasValue() ? this.orders.value() : undefined),
        computation: (value, previous) => value ?? previous?.value,
    });

    list = computed(() => this.last()?.data ?? []);
    total = computed(() => this.last()?.total ?? 0);

    selectFilter(filter: Filter) {
        this.filter.set(filter);
        this.menuOpen.set(false);
        this.page.set(1);
    }

    selectPeriod(period: Period) {
        this.period.set(period);
        this.menuOpen.set(false);
        this.page.set(1);
    }

    productsLabel(order: PurchaseOrderSummary) {
        return `${order.products_count} produit${order.products_count > 1 ? "s" : ""}`;
    }

    openOrder(order: PurchaseOrderSummary) {
        this.router.navigate(["/purchase-orders", order.id]);
    }
}
