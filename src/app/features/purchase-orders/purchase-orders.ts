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

    filter = signal<Filter>("ALL");
    menuOpen = signal(false);
    currentLabel = computed(() => this.filters.find((f) => f.id === this.filter())?.label ?? "");
    page = signal(1);
    pageSize = storedPageSize("purchase-orders");

    orders = rxResource({
        params: () => ({
            status: this.filter() === "ALL" ? null : (this.filter() as PurchaseOrderStatus),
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

    productsLabel(order: PurchaseOrderSummary) {
        return `${order.products_count} produit${order.products_count > 1 ? "s" : ""}`;
    }

    openOrder(order: PurchaseOrderSummary) {
        this.router.navigate(["/purchase-orders", order.id]);
    }
}
