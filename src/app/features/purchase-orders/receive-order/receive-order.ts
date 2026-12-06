import { HttpErrorResponse } from "@angular/common/http";
import { Component, DestroyRef, computed, inject, linkedSignal, signal } from "@angular/core";
import { rxResource, takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { map } from "rxjs";

import { getBackLink } from "../../../core/back-link";
import { AuthService } from "../../../core/auth/auth.service";
import { PurchaseOrderItem } from "../../../core/stock/purchase-order.model";
import { PurchaseOrderService } from "../../../core/stock/purchase-order.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import {
    isMeasured,
    lineAmount,
    plainQuantity,
    quantityError,
    readQuantity,
    roundQuantity,
    unitShort,
    Unit,
} from "../../../shared/quantity/quantity";
import { ToastService } from "../../../shared/toast/toast.service";
import { categoryTone, productInitials } from "../../products/product-look";
import { readPrice, showPrice, tidyPrice } from "../price-text";

interface Line {
    item: PurchaseOrderItem;
    remaining: number;
    // Quantité qui arrive maintenant
    quantity: number;
    // Prix d'achat à l'arrivée (administrateur seulement)
    price: string;
}

@Component({
    selector: "app-receive-order",
    imports: [RouterLink, PageHeader, Icon, FcfaPipe],
    templateUrl: "./receive-order.html",
    styleUrls: ["../order-common.css", "./receive-order.css"],
})
export class ReceiveOrder {
    private orderService = inject(PurchaseOrderService);
    private toast = inject(ToastService);
    private router = inject(Router);
    private destroyRef = inject(DestroyRef);
    protected isAdmin = inject(AuthService).isAdmin;

    protected back = getBackLink("/purchase-orders", "Commandes");
    protected plain = plainQuantity;
    protected initials = productInitials;
    protected tone = categoryTone;
    protected unitOf = (line: Line) => unitShort(line.item.unit as Unit);
    protected measured = (line: Line) => isMeasured(line.item.unit as Unit);

    private id = toSignal(
        inject(ActivatedRoute).paramMap.pipe(map((params) => Number(params.get("id")))),
    );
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

    // Une commande terminée ou annulée n'attend plus rien
    open = computed(() => {
        const status = this.data()?.status;
        return status === "PENDING" || status === "PARTIAL";
    });

    // Tout le reste arrive par défaut ; l'utilisateur corrige un manque
    lines = linkedSignal<PurchaseOrderItem[] | undefined, Line[]>({
        source: () => (this.open() ? this.data()?.items : undefined),
        computation: (items) =>
            (items ?? [])
                .map((item) => ({
                    item,
                    remaining: roundQuantity(item.quantity - item.received_quantity),
                    quantity: roundQuantity(item.quantity - item.received_quantity),
                    price: item.unit_price !== undefined ? showPrice(item.unit_price) : "",
                }))
                .filter((line) => line.remaining > 0),
    });

    all = signal(true);
    finish = signal(false);
    saving = signal(false);
    error = signal<string | null>(null);

    arriving = computed(() => this.lines().filter((line) => line.quantity > 0));

    // Terminer sans rien recevoir n'est permis que si une arrivée a déjà eu lieu : le reste ne viendra pas
    private alreadyReceived = computed(() =>
        (this.data()?.items ?? []).some((item) => item.received_quantity > 0),
    );

    canSave = computed(
        () =>
            !this.saving() &&
            (this.arriving().length > 0 || (this.finish() && this.alreadyReceived())) &&
            this.lines().every((line) => this.priceOf(line) !== null),
    );

    priceOf(line: Line): number | null {
        if (!this.isAdmin()) return 0;
        return readPrice(line.price);
    }

    amount(line: Line) {
        return lineAmount(line.quantity, this.priceOf(line) ?? 0);
    }

    total = computed(() => this.lines().reduce((sum, line) => sum + this.amount(line), 0));

    chooseAll(value: boolean) {
        this.all.set(value);
        if (value) {
            this.lines.update((lines) =>
                lines.map((line) => ({ ...line, quantity: line.remaining })),
            );
            this.finish.set(false);
        }
    }

    step(line: Line, delta: number) {
        const quantity = roundQuantity(
            Math.min(line.remaining, Math.max(0, line.quantity + delta)),
        );
        this.update(line, { quantity });
    }

    // Une saisie invalide ou trop grande garde l'ancienne quantité
    setQuantity(line: Line, value: string, input: HTMLInputElement) {
        const quantity = readQuantity(value);
        if (
            quantity === null ||
            quantity > line.remaining ||
            quantityError(quantity, line.item.unit as Unit, true)
        ) {
            input.value = plainQuantity(line.quantity);
            return;
        }
        this.update(line, { quantity: roundQuantity(quantity) });
    }

    setPrice(line: Line, value: string) {
        this.update(line, { price: value });
    }

    tidy(line: Line) {
        this.update(line, { price: tidyPrice(line.price) });
    }

    private update(line: Line, changes: Partial<Line>) {
        this.lines.update((lines) =>
            lines.map((current) => (current === line ? { ...current, ...changes } : current)),
        );
    }

    save() {
        const id = this.id();
        if (!this.canSave() || !id) return;

        this.saving.set(true);
        this.error.set(null);

        this.orderService
            .receiveOrder(id, {
                finish: this.finish(),
                lines: this.lines().map((line) => ({
                    productId: line.item.product_id,
                    quantity: line.quantity,
                    ...(this.isAdmin() ? { unitPrice: this.priceOf(line) ?? 0 } : {}),
                })),
            })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.toast.show("Arrivée enregistrée : le stock est à jour.");
                    this.router.navigate(["/purchase-orders", id], { replaceUrl: true });
                },
                error: (err: HttpErrorResponse) => {
                    this.saving.set(false);
                    this.error.set(
                        err.error?.message ?? "Impossible d'enregistrer l'arrivée. Réessayez.",
                    );
                },
            });
    }
}
