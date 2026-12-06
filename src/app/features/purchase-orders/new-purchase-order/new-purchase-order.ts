import { HttpErrorResponse } from "@angular/common/http";
import { Component, DestroyRef, computed, inject, signal, viewChild } from "@angular/core";
import { rxResource, takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";
import { catchError, forkJoin, of } from "rxjs";

import { getBackLink } from "../../../core/back-link";
import { Product } from "../../../core/stock/product.model";
import { ProductService } from "../../../core/stock/product.service";
import { PurchaseOrderService } from "../../../core/stock/purchase-order.service";
import { SupplierService } from "../../../core/stock/supplier.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { ScanButton } from "../../../shared/scan-button/scan-button";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { QuantityPipe } from "../../../shared/quantity/quantity.pipe";
import {
    isMeasured,
    lineAmount,
    plainQuantity,
    quantityError,
    readQuantity,
    roundQuantity,
    unitShort,
} from "../../../shared/quantity/quantity";
import { ToastService } from "../../../shared/toast/toast.service";
import { ProductForm } from "../../products/product-form/product-form";
import { categoryTone, productInitials } from "../../products/product-look";
import { readPrice, showPrice, tidyPrice } from "../price-text";

interface Line {
    product: Product;
    quantity: number;
    // Prix d'achat par unité, saisi en texte
    price: string;
}

const MAX_PRODUCTS = 100;

const toId = (value: string | null) => {
    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
};

@Component({
    selector: "app-new-purchase-order",
    imports: [PageHeader, Icon, ScanButton, ProductForm, FcfaPipe, QuantityPipe],
    templateUrl: "./new-purchase-order.html",
    styleUrls: ["../order-common.css", "./new-purchase-order.css"],
})
export class NewPurchaseOrder {
    private orderService = inject(PurchaseOrderService);
    private productService = inject(ProductService);
    private supplierService = inject(SupplierService);
    private toast = inject(ToastService);
    private router = inject(Router);
    private destroyRef = inject(DestroyRef);

    protected back = getBackLink("/purchase-orders", "Commandes");
    protected initials = productInitials;
    protected tone = categoryTone;
    protected plain = plainQuantity;
    protected unitOf = (line: Line) => unitShort(line.product.unit);
    protected measured = (line: Line) => isMeasured(line.product.unit);

    lines = signal<Line[]>([]);
    supplierId = signal<number | null>(null);
    note = signal("");
    saving = signal(false);
    // Code scanné sans produit : on propose de le créer
    unknownCode = signal<string | null>(null);
    private productForm = viewChild.required(ProductForm);
    error = signal<string | null>(null);

    // Panneau « Nouveau fournisseur », comme sur la fiche produit
    addingSupplier = signal(false);
    savingSupplier = signal(false);
    supplierError = signal<string | null>(null);
    supplierName = signal("");
    supplierPhone = signal("");

    suppliers = rxResource({ stream: () => this.supplierService.getSuppliers() });
    supplierList = computed(() => (this.suppliers.hasValue() ? this.suppliers.value() : []));

    // Recherche d'un produit à ajouter
    search = signal("");
    searchFocused = signal(false);
    private searchTimer?: ReturnType<typeof setTimeout>;
    private blurTimer?: ReturnType<typeof setTimeout>;
    showResults = computed(() => this.searchFocused() || this.search().trim().length > 0);

    products = rxResource({
        params: () => (this.showResults() ? this.search().trim() : undefined),
        stream: ({ params }) =>
            this.productService.getProducts({
                search: params,
                categoryId: null,
                stockStatus: null,
                status: "active",
                page: 1,
                limit: 6,
            }),
    });
    results = computed(() => {
        const taken = new Set(this.lines().map((line) => line.product.id));
        return (this.products.hasValue() ? this.products.value().data : []).filter(
            (product) => !taken.has(product.id),
        );
    });

    // Produits en rupture ou presque, proposés en un clic
    suggestions = rxResource({
        stream: () =>
            forkJoin(
                (["OUT_OF_STOCK", "LOW"] as const).map((stockStatus) =>
                    this.productService
                        .getProducts({
                            search: "",
                            categoryId: null,
                            stockStatus,
                            status: "active",
                            page: 1,
                            limit: 6,
                        })
                        .pipe(catchError(() => of(null))),
                ),
            ),
    });
    suggestionList = computed(() => {
        const taken = new Set(this.lines().map((line) => line.product.id));
        const found = this.suggestions.hasValue() ? this.suggestions.value() : [];
        return found
            .flatMap((page) => page?.data ?? [])
            .filter((product) => !taken.has(product.id))
            .slice(0, 6);
    });

    total = computed(() => this.lines().reduce((sum, line) => sum + this.amount(line), 0));

    canSave = computed(
        () =>
            this.lines().length > 0 &&
            !this.saving() &&
            this.lines().every((line) => line.quantity > 0 && this.priceOf(line) !== null),
    );

    constructor() {
        this.destroyRef.onDestroy(() => {
            clearTimeout(this.searchTimer);
            clearTimeout(this.blurTimer);
        });

        // Depuis les alertes ou la fiche produit : ?supplierId=2&items=5:12,7:3
        const params = inject(ActivatedRoute).snapshot.queryParamMap;
        const supplierId = toId(params.get("supplierId"));
        if (supplierId) this.supplierId.set(supplierId);

        const wanted = (params.get("items") ?? "")
            .split(",")
            .map((part) => part.split(":"))
            .map(([id, quantity]) => ({ id: toId(id), quantity: readQuantity(quantity) }))
            .filter((item): item is { id: number; quantity: number | null } => item.id !== null)
            .slice(0, MAX_PRODUCTS);

        if (wanted.length > 0) {
            forkJoin(
                wanted.map((item) =>
                    this.productService.getProduct(item.id).pipe(catchError(() => of(null))),
                ),
            )
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe((found) => {
                    found.forEach((product, index) => {
                        if (product) this.addProduct(product, wanted[index].quantity ?? undefined);
                    });
                    if (found.some((product) => !product)) {
                        this.error.set("Un produit demandé n'existe plus.");
                    }
                });
        }
    }

    onSearch(value: string) {
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => this.search.set(value), 250);
    }

    // Le délai laisse passer le clic sur un résultat avant de replier la liste
    onSearchBlur() {
        clearTimeout(this.blurTimer);
        this.blurTimer = setTimeout(() => this.searchFocused.set(false), 150);
    }

    addProduct(product: Product, quantity?: number) {
        if (this.lines().some((line) => line.product.id === product.id)) return;
        if (this.lines().length >= MAX_PRODUCTS) return;

        const size = isMeasured(product.unit) ? Number(product.purchase_size) || 1 : 1;
        this.lines.update((lines) => [
            ...lines,
            {
                product,
                quantity: quantity && quantity > 0 ? quantity : size,
                price: product.purchase_price ? showPrice(product.purchase_price) : "",
            },
        ]);
        clearTimeout(this.searchTimer);
        this.search.set("");
        this.searchFocused.set(false);
        const box = document.getElementById("order-search") as HTMLInputElement | null;
        if (box) box.value = "";
    }

    // Code scanné : le produit qui le porte est ajouté, sinon on propose de le créer
    onScanned(code: string) {
        this.unknownCode.set(null);
        this.productService
            .getProducts({
                search: code,
                categoryId: null,
                stockStatus: null,
                status: "active",
                page: 1,
                limit: 2,
            })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (page) => {
                    const match = page.data.find((p) => p.barcode === code) ?? page.data[0];
                    if (match) this.addProduct(match);
                    else this.unknownCode.set(code);
                },
                error: () => this.error.set("Impossible de chercher ce code."),
            });
    }

    newProduct(barcode = "") {
        this.productForm().openNew(null, barcode);
    }

    // Le produit créé arrive directement dans la commande
    onProductCreated(id: number) {
        this.unknownCode.set(null);
        this.productService
            .getProduct(id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (product) => this.addProduct(product),
                error: () => this.error.set("Produit créé, mais impossible de l'ajouter."),
            });
    }

    // Ajoute d'un coup tous les produits à réapprovisionner
    addAllSuggestions() {
        this.suggestionList().forEach((product) => this.addProduct(product));
    }

    openSupplierForm() {
        this.supplierName.set("");
        this.supplierPhone.set("");
        this.supplierError.set(null);
        this.addingSupplier.set(true);
        setTimeout(() => document.getElementById("new-supplier-name")?.focus());
    }

    cancelSupplier() {
        if (this.savingSupplier()) return;
        this.addingSupplier.set(false);
    }

    addSupplier() {
        if (this.savingSupplier()) return;
        const name = this.supplierName().trim();
        if (!name) {
            this.supplierError.set("Le nom est obligatoire.");
            return;
        }

        // Déjà dans la liste : on le choisit au lieu de créer un doublon
        const existing = this.supplierList().find(
            (s) => s.name.toLowerCase() === name.toLowerCase(),
        );
        if (existing) {
            this.supplierId.set(existing.id);
            this.addingSupplier.set(false);
            return;
        }

        this.savingSupplier.set(true);
        this.supplierError.set(null);
        this.supplierService
            .createSupplier({ name, telephone: this.supplierPhone().trim() || null })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (supplier) => {
                    this.savingSupplier.set(false);
                    this.addingSupplier.set(false);
                    if (this.suppliers.hasValue()) {
                        this.suppliers.update((list) => [...(list ?? []), supplier]);
                    } else {
                        this.suppliers.reload();
                    }
                    this.supplierId.set(supplier.id);
                },
                error: (err: HttpErrorResponse) => {
                    this.savingSupplier.set(false);
                    this.supplierError.set(
                        err.error?.message ?? "Impossible d'ajouter le fournisseur.",
                    );
                },
            });
    }

    remove(id: number) {
        this.lines.update((lines) => lines.filter((line) => line.product.id !== id));
    }

    step(line: Line, delta: number) {
        const quantity = roundQuantity(Math.max(1, line.quantity + delta));
        this.update(line, { quantity });
    }

    // Une saisie invalide garde l'ancienne quantité
    setQuantity(line: Line, value: string, input: HTMLInputElement) {
        const quantity = readQuantity(value);
        if (quantity === null || quantity <= 0 || quantityError(quantity, line.product.unit)) {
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

    priceOf(line: Line): number | null {
        return readPrice(line.price);
    }

    // Ancien prix d'achat du produit, seulement s'il diffère de celui saisi
    changed(line: Line): number | null {
        const last = Number(line.product.purchase_price) || 0;
        const price = this.priceOf(line);
        return last > 0 && price !== null && price !== last ? last : null;
    }

    amount(line: Line) {
        return lineAmount(line.quantity, this.priceOf(line) ?? 0);
    }

    save() {
        if (!this.canSave()) return;

        this.saving.set(true);
        this.error.set(null);

        this.orderService
            .createOrder({
                supplierId: this.supplierId(),
                note: this.note().trim() || null,
                items: this.lines().map((line) => ({
                    productId: line.product.id,
                    quantity: line.quantity,
                    unitPrice: this.priceOf(line) ?? 0,
                })),
            })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (order) => {
                    this.toast.show("Commande enregistrée.");
                    this.router.navigate(["/purchase-orders", order.id], { replaceUrl: true });
                },
                error: (err: HttpErrorResponse) => {
                    this.saving.set(false);
                    this.error.set(
                        err.error?.message ?? "Impossible d'enregistrer la commande. Réessayez.",
                    );
                },
            });
    }
}
