import { categoryTone, productInitials } from "../../products/product-look";
import {
    Component,
    DestroyRef,
    ElementRef,
    computed,
    effect,
    inject,
    signal,
    viewChild,
} from "@angular/core";
import { rxResource, takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { HttpErrorResponse } from "@angular/common/http";
import { FormsModule } from "@angular/forms";
import { map } from "rxjs";

import { getBackLink } from "../../../core/back-link";
import { AuthService } from "../../../core/auth/auth.service";
import { NetworkService } from "../../../core/offline/network.service";
import {
    COST_LABELS,
    PurchaseCostKind,
    PurchaseOrderItem,
    STATUS_BADGES,
    STATUS_LABELS,
} from "../../../core/stock/purchase-order.model";
import { PurchaseOrderService } from "../../../core/stock/purchase-order.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { NeedsNetwork } from "../../../shared/needs-network/needs-network";
import { AmountInput } from "../../../shared/amount-input/amount-input";
import { OfflineEmpty } from "../../../shared/offline-empty/offline-empty";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";
import { QuantityPipe } from "../../../shared/quantity/quantity.pipe";
import { ToastService } from "../../../shared/toast/toast.service";

@Component({
    selector: "app-purchase-order-page",
    imports: [
        RouterLink,
        FormsModule,
        AmountInput,
        NeedsNetwork,
        Icon,
        PageHeader,
        OfflineEmpty,
        FcfaPipe,
        ShopDatePipe,
        QuantityPipe,
    ],
    templateUrl: "./purchase-order-page.html",
    styleUrls: [
        "../../../shared/dialog/dialog.css",
        "../order-common.css",
        "./purchase-order-page.css",
    ],
})
export class PurchaseOrderPage {
    protected back = getBackLink("/purchase-orders", "Retour aux commandes");
    private orderService = inject(PurchaseOrderService);
    private network = inject(NetworkService);
    protected offline = computed(() => !this.network.online());
    protected isAdmin = inject(AuthService).isAdmin;

    protected initials = productInitials;
    protected tone = categoryTone;
    protected labels = STATUS_LABELS;
    protected badges = STATUS_BADGES;
    protected costLabels = COST_LABELS;
    protected costKinds = Object.keys(COST_LABELS) as PurchaseCostKind[];
    private toast = inject(ToastService);
    private destroyRef = inject(DestroyRef);

    // Formulaire d'ajout d'un frais, la caisse est cochée par défaut
    selected = signal<PurchaseOrderItem | null>(null);
    costKind = signal<PurchaseCostKind>("TRANSPORT");
    costAmount = signal<number | null>(null);
    costFromCash = signal(true);
    // Le tiroir ne suffit pas : ce qui manque, en attente d'accord pour le payer de sa poche
    costMissing = signal<number | null>(null);
    savingCost = signal(false);
    costError = signal<string | null>(null);

    constructor() {
        effect(() => {
            const dialog = this.lineDialog()?.nativeElement;
            if (!dialog) return;
            if (this.selected() && !dialog.open) dialog.showModal();
            else if (!this.selected() && dialog.open) dialog.close();
        });
    }

    private id = toSignal(
        inject(ActivatedRoute).paramMap.pipe(map((params) => Number(params.get("id")))),
    );

    // Un identifiant qui n'est pas un entier n'est même pas demandé au backend
    validId = computed(() => {
        const id = this.id();
        return id !== undefined && Number.isInteger(id) && id > 0;
    });

    order = rxResource({
        params: () => (this.validId() ? this.id() : undefined),
        stream: ({ params }) => this.orderService.getOrder(params),
    });

    data = computed(() => (this.order.hasValue() ? this.order.value() : undefined));

    notFound = computed(
        () =>
            !this.validId() ||
            (this.order.error() as HttpErrorResponse | undefined)?.status === 404,
    );

    canReceive = computed(() => {
        const status = this.data()?.status;
        return status === "PENDING" || status === "PARTIAL";
    });

    canAddCost = computed(() => this.isAdmin() && this.data()?.status !== "CANCELLED");
    canSaveCost = computed(() => (this.costAmount() ?? 0) > 0 && !this.savingCost());

    openCostForm() {
        this.costKind.set("TRANSPORT");
        this.costAmount.set(null);
        this.costFromCash.set(true);
        this.costMissing.set(null);
        this.costError.set(null);
        this.costDialog()?.nativeElement.showModal();
    }

    closeCostForm() {
        if (!this.savingCost()) this.costDialog()?.nativeElement.close();
    }

    saveCost() {
        const id = this.id();
        const amount = this.costAmount();
        if (!id || !amount || this.savingCost()) return;
        this.savingCost.set(true);
        this.costError.set(null);
        this.orderService
            .addCost(id, {
                kind: this.costKind(),
                amount,
                paidFromCash: this.costFromCash(),
                ...(this.costFromCash() && this.costMissing() !== null
                    ? { coverShortfall: true }
                    : {}),
            })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.savingCost.set(false);
                    this.costDialog()?.nativeElement.close();
                    this.toast.show("Frais ajouté.");
                    this.order.reload();
                },
                error: (err: HttpErrorResponse) => {
                    this.savingCost.set(false);
                    if (err.status === 409 && err.error?.code === "CASH_SHORT") {
                        this.costMissing.set(Number(err.error.missing) || amount);
                        return;
                    }
                    this.costError.set(
                        err.error?.message ?? "Impossible d'ajouter le frais. Réessayez.",
                    );
                },
            });
    }

    // Une commande ne s'annule que tant que rien n'est arrivé et qu'aucun frais n'est noté
    canCancel = computed(
        () =>
            this.isAdmin() &&
            this.data()?.status === "PENDING" &&
            (this.data()?.costs.length ?? 0) === 0,
    );
    cancelling = signal(false);
    cancelError = signal<string | null>(null);

    private costDialog = viewChild<ElementRef<HTMLDialogElement>>("costDialog");
    private lineDialog = viewChild<ElementRef<HTMLDialogElement>>("lineDialog");
    private cancelDialog = viewChild<ElementRef<HTMLDialogElement>>("cancelDialog");

    askCancel() {
        this.cancelError.set(null);
        this.cancelDialog()?.nativeElement.showModal();
    }

    closeCancel() {
        if (!this.cancelling()) this.cancelDialog()?.nativeElement.close();
    }

    cancelOrder() {
        const id = this.id();
        if (!id || this.cancelling()) return;
        this.cancelling.set(true);
        this.cancelError.set(null);
        this.orderService
            .cancelOrder(id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.cancelling.set(false);
                    this.cancelDialog()?.nativeElement.close();
                    this.toast.show("Commande annulée.");
                    this.order.reload();
                },
                error: (err: HttpErrorResponse) => {
                    this.cancelling.set(false);
                    this.cancelError.set(
                        err.error?.message ?? "Impossible d'annuler la commande. Réessayez.",
                    );
                },
            });
    }

    orderedValue = computed(() =>
        (this.data()?.items ?? []).reduce((sum, i) => sum + i.quantity * (i.unit_price ?? 0), 0),
    );
    receivedPercent = computed(() => {
        const items = this.data()?.items ?? [];
        const wanted = items.reduce((sum, i) => sum + i.quantity, 0);
        const got = items.reduce((sum, i) => sum + Math.min(i.received_quantity, i.quantity), 0);
        return wanted > 0 ? Math.round((got / wanted) * 100) : 0;
    });
    feesTotal = computed(() => (this.data()?.costs ?? []).reduce((sum, c) => sum + c.amount, 0));

    // Prix de revient d'une ligne reçue : valeur reçue et frais répartis, divisés par la quantité reçue
    lineCost(item: PurchaseOrderItem) {
        if (!item.received_quantity) return null;
        return ((item.received_value ?? 0) + (item.fees_allocated ?? 0)) / item.received_quantity;
    }
}
