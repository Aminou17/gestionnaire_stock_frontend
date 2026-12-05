import { HttpErrorResponse } from "@angular/common/http";
import {
    Component,
    DestroyRef,
    ElementRef,
    computed,
    inject,
    signal,
    viewChild,
} from "@angular/core";
import { rxResource, takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { Router } from "@angular/router";

import { Supplier } from "../../core/stock/supplier.model";
import { SupplierService } from "../../core/stock/supplier.service";
import { PageHeader } from "../../layout/page-header/page-header";
import { ActionItem, ActionMenu } from "../../shared/action-menu/action-menu";
import { Icon } from "../../shared/icon/icon";
import { EmptyState } from "../../shared/empty-state/empty-state";
import { Pagination, clientPaging } from "../../shared/pagination/pagination";
import { ShopSettingsService } from "../../core/shop/shop-settings.service";
import { formatPhone } from "../../shared/phone";
import { SupplierForm } from "./supplier-form/supplier-form";
import { NetworkService } from "../../core/offline/network.service";
import { NeedsNetwork } from "../../shared/needs-network/needs-network";
import { OfflineEmpty } from "../../shared/offline-empty/offline-empty";

type View = "active" | "deleted";

// Page réservée à l'administrateur (adminGuard sur la route, 403 côté backend)
@Component({
    selector: "app-suppliers",
    imports: [
        PageHeader,
        Icon,
        ActionMenu,
        SupplierForm,
        Pagination,
        EmptyState,
        NeedsNetwork,
        OfflineEmpty,
    ],
    templateUrl: "./suppliers.html",
    styleUrl: "./suppliers.css",
})
export class Suppliers {
    protected rowActions: ActionItem[] = [
        { id: "edit", label: "Modifier", icon: "edit" },
        { id: "delete", label: "Supprimer", icon: "trash", danger: true },
    ];

    private supplierService = inject(SupplierService);
    private network = inject(NetworkService);
    protected offline = computed(() => !this.network.online());
    private router = inject(Router);
    private shop = inject(ShopSettingsService);
    private destroyRef = inject(DestroyRef);

    private supplierForm = viewChild.required(SupplierForm);
    private confirmDialog = viewChild.required<ElementRef<HTMLDialogElement>>("confirmBox");

    suppliers = rxResource({ stream: () => this.supplierService.getSuppliers("all") });
    all = computed(() => (this.suppliers.hasValue() ? this.suppliers.value() : []));

    search = signal("");
    view = signal<View>("active");

    activeCount = computed(() => this.all().filter((s) => s.is_active).length);
    deletedCount = computed(() => this.all().filter((s) => !s.is_active).length);

    // La liste est courte, on filtre dans le navigateur
    list = computed(() => {
        const search = this.search().trim().toLowerCase();
        const showDeleted = this.view() === "deleted";
        return this.all().filter(
            (s) =>
                s.is_active !== showDeleted &&
                [s.name, s.contact, s.telephone, s.email].some((text) =>
                    text?.toLowerCase().includes(search),
                ),
        );
    });

    paging = clientPaging(
        () => this.list(),
        "suppliers",
        () => this.search() + this.view(),
    );

    protected formatPhone = (phone: string) => formatPhone(phone, this.shop.defaultCountryCode());

    // Suppression
    toDelete = signal<Supplier | null>(null);
    deleting = signal(false);
    deleteError = signal<string | null>(null);

    restoringId = signal<number | null>(null);
    restoreError = signal<string | null>(null);

    selectView(view: View) {
        this.view.set(view);
        this.restoreError.set(null);
    }

    openSupplier(supplier: Supplier) {
        this.router.navigate(["/suppliers", supplier.id]);
    }

    onMenu(supplier: Supplier, action: string) {
        if (action === "edit") this.editSupplier(supplier);
        if (action === "delete") this.askDelete(supplier);
    }

    newSupplier() {
        this.supplierForm().openNew();
    }

    editSupplier(supplier: Supplier) {
        this.supplierForm().openEdit(supplier);
    }

    onSaved() {
        // Le fournisseur enregistré doit être visible, quelle que soit la recherche en cours
        this.search.set("");
        this.view.set("active");
        this.suppliers.reload();
    }

    askDelete(supplier: Supplier) {
        this.toDelete.set(supplier);
        this.deleteError.set(null);
        this.confirmDialog().nativeElement.showModal();
    }

    closeConfirm() {
        if (this.deleting()) return;
        this.confirmDialog().nativeElement.close();
    }

    onConfirmBackdrop(event: MouseEvent) {
        if (event.target === event.currentTarget) this.closeConfirm();
    }

    onConfirmCancel(event: Event) {
        if (this.deleting()) event.preventDefault();
    }

    deleteSupplier() {
        const supplier = this.toDelete();
        if (!supplier || this.deleting()) return;

        this.deleting.set(true);
        this.deleteError.set(null);

        this.supplierService
            .deleteSupplier(supplier.id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.deleting.set(false);
                    this.closeConfirm();
                    this.suppliers.reload();
                },
                error: (err: HttpErrorResponse) => {
                    this.deleting.set(false);
                    this.deleteError.set(
                        err.error?.message ?? "Impossible de supprimer le fournisseur.",
                    );
                },
            });
    }

    restoreSupplier(supplier: Supplier) {
        if (this.restoringId() !== null) return;

        this.restoringId.set(supplier.id);
        this.restoreError.set(null);

        this.supplierService
            .restoreSupplier(supplier.id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.restoringId.set(null);
                    this.suppliers.reload();
                },
                error: (err: HttpErrorResponse) => {
                    this.restoringId.set(null);
                    this.restoreError.set(
                        err.error?.message ?? "Impossible de restaurer le fournisseur.",
                    );
                },
            });
    }
}
