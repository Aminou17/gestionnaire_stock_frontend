import { NgTemplateOutlet } from "@angular/common";
import { HttpClient, HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, computed, inject, signal, viewChild } from "@angular/core";
import { rxResource, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";
import { map } from "rxjs";

import { getBackLink } from "../../../core/back-link";
import { AuthService } from "../../../core/auth/auth.service";
import { NetworkService } from "../../../core/offline/network.service";
import { LowStockAlertService } from "../../../core/stock/low-stock-alert.service";
import { ProductService } from "../../../core/stock/product.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { resizeAvatar, resizeThumb } from "../../../shared/avatar/avatar-resizer";
import { ActionItem, ActionMenu } from "../../../shared/action-menu/action-menu";
import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ProductForm } from "../product-form/product-form";
import { AdjustDialog } from "../../stock-movements/adjust-dialog/adjust-dialog";
import { CostLine, ProductCosts } from "../product-costs/product-costs";
import { API_URL } from "../../../core/api.config";
import { ProductMovements } from "../product-movements/product-movements";
import { categoryTone, marginPercent, productInitials } from "../product-look";
import { ToastService } from "../../../shared/toast/toast.service";
import { NeedsNetwork } from "../../../shared/needs-network/needs-network";
import { OfflineEmpty } from "../../../shared/offline-empty/offline-empty";
import { QuantityPipe } from "../../../shared/quantity/quantity.pipe";
import { formatQuantity, isMeasured } from "../../../shared/quantity/quantity";
import { FormatPricePipe } from "../../../shared/quantity/format-price.pipe";

@Component({
    selector: "app-product-page",
    imports: [
        FormatPricePipe,
        QuantityPipe,
        NgTemplateOutlet,
        PageHeader,
        Icon,
        FcfaPipe,
        ProductForm,
        ProductMovements,
        ProductCosts,
        AdjustDialog,
        ActionMenu,
        NeedsNetwork,
        OfflineEmpty,
    ],
    templateUrl: "./product-page.html",
    styleUrl: "./product-page.css",
})
export class ProductPage {
    private productService = inject(ProductService);
    private stockAlerts = inject(LowStockAlertService);
    private router = inject(Router);
    protected auth = inject(AuthService);

    // Fiche relue depuis l'appareil sans internet : on peut encore vendre, pas modifier
    private network = inject(NetworkService);
    protected offline = computed(() => !this.network.online());

    back = getBackLink("/products", "Produits");

    // Le formulaire n'existe que pour l'admin
    private form = viewChild(ProductForm);
    private adjustDialog = viewChild(AdjustDialog);
    private history = viewChild(ProductMovements);
    private confirmDialog = viewChild.required<ElementRef<HTMLDialogElement>>("confirm");
    private viewer = viewChild.required<ElementRef<HTMLDialogElement>>("viewer");

    private id = toSignal(
        inject(ActivatedRoute).paramMap.pipe(map((params) => Number(params.get("id")))),
    );

    product = rxResource({
        // Un identifiant illisible dans l'adresse ne lance aucune requête
        params: () => (Number.isInteger(this.id()) ? this.id() : undefined),
        stream: ({ params }) => this.productService.getProduct(params!),
    });

    data = computed(() => (this.product.hasValue() ? this.product.value() : undefined));

    // Le backend répond 404 pour un produit inexistant ou supprimé
    notFound = computed(
        () => (this.product.error() as HttpErrorResponse | undefined)?.status === 404,
    );
    errorMessage = computed(() => {
        if (this.notFound()) return "Ce produit est introuvable ou a été supprimé.";
        const err = this.product.error() as HttpErrorResponse | undefined;
        return err?.error?.message ?? "Impossible de charger le produit.";
    });

    private http = inject(HttpClient);

    // Historique des achats, lu ici pour prévenir quand le dernier achat dépasse le prix de vente
    costs = rxResource({
        params: () => (this.auth.isAdmin() ? this.id() : undefined),
        stream: ({ params }) => this.http.get<CostLine[]>(`${API_URL}/products/${params}/costs`),
    });

    // Revient du dernier achat reçu, s'il dépasse le prix de vente
    lossCost = computed(() => {
        const product = this.data();
        const last = this.costs.hasValue() ? this.costs.value()[0] : undefined;
        return product && last && last.cost_price > product.sale_price ? last.cost_price : null;
    });

    // Le prix de revient (achat et frais) ; à défaut, le prix d'achat
    unitCost = computed(() => {
        const product = this.data();
        if (product?.purchase_price === undefined) return undefined;
        const cost = Number(product.cost_price);
        return cost > 0 ? cost : product.purchase_price;
    });

    // Marge en francs et en pourcentage sur le prix de revient, seulement pour l'admin
    margin = computed(() => {
        const product = this.data();
        const cost = this.unitCost();
        const percent = product ? marginPercent(product.sale_price, cost) : null;
        if (!product || percent === null) return null;
        // Produit au mètre : marge sur le pas de vente (3 m), comme dans le formulaire
        const step = isMeasured(product.unit) ? Number(product.sale_step) || 1 : 1;
        return {
            amount: Math.round((product.sale_price - (cost ?? 0)) * step),
            per: isMeasured(product.unit) ? `/ ${formatQuantity(step, product.unit)} · ` : "",
            percent,
        };
    });

    // Jauge du stock : le trait au milieu marque le seuil d'alerte, la barre est pleine au double du seuil
    gauge = computed(() => {
        const product = this.data();
        const min = product?.effective_min_stock;
        if (!product || !min) return null;
        return {
            percent: Math.min(100, Math.round((product.theoretical_stock / (min * 2)) * 100)),
            // Orange avant d'atteindre le seuil, pour prévenir à temps
            near: product.theoretical_stock <= min * 1.25,
        };
    });

    initials = productInitials;
    tone = categoryTone;

    photoSaving = signal(false);
    photoError = signal<string | null>(null);

    async pickPhoto(event: Event) {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        input.value = "";
        if (!file) return;

        this.photoError.set(null);
        try {
            const [image, thumb] = await Promise.all([
                resizeAvatar(file, 320, 85000),
                resizeThumb(file),
            ]);
            this.sendPhoto(image, thumb);
        } catch (err) {
            this.photoError.set((err as Error).message);
        }
    }

    removePhoto() {
        this.photoError.set(null);
        this.sendPhoto(null);
    }

    private sendPhoto(image: string | null, thumb: string | null = null) {
        this.photoSaving.set(true);

        this.productService.setImage(this.id()!, image, thumb).subscribe({
            next: () => {
                this.photoSaving.set(false);
                this.product.reload();
            },
            error: (err: HttpErrorResponse) => {
                this.photoSaving.set(false);
                this.photoError.set(err.error?.message ?? "Impossible d'enregistrer la photo.");
            },
        });
    }

    openPhoto() {
        this.viewer().nativeElement.showModal();
    }

    closePhoto() {
        this.viewer().nativeElement.close();
    }

    onViewerClick(event: MouseEvent) {
        if (event.target === this.viewer().nativeElement) {
            this.closePhoto();
        }
    }

    deleting = signal(false);
    deleteError = signal<string | null>(null);

    sell() {
        this.router.navigate(["/sales/new"], { queryParams: { productId: this.id() } });
    }

    // Menu des trois points : la photo ne peut être retirée que si elle existe
    menuItems = computed<ActionItem[]>(() => [
        { id: "edit", label: "Modifier", icon: "edit" },
        { id: "adjust", label: "Régulariser le stock", icon: "movements" },
        { id: "order", label: "Commander ce produit", icon: "truck" },
        ...(this.data()?.image
            ? [{ id: "photo", label: "Retirer la photo", icon: "image" } as ActionItem]
            : []),
        { id: "delete", label: "Supprimer", icon: "ban", danger: true, separated: true },
    ]);

    onPick(id: string) {
        if (id === "adjust") this.adjust();
        else if (id === "order") this.orderProduct();
        else if (id === "edit") this.edit();
        else if (id === "photo") this.removePhoto();
        else if (id === "delete") this.askDelete();
    }

    // Message de confirmation après un ajustement du stock
    private toast = inject(ToastService);

    adjust() {
        const product = this.data();
        if (product) this.adjustDialog()?.show(product);
    }

    onAdjusted(message: string) {
        this.toast.show(message);
        this.product.reload();
        this.history()?.reload();
        this.stockAlerts.alerts.reload();
    }

    addStock() {
        this.router.navigate(["/stock-entries/new"], {
            queryParams: { productId: this.id() },
            state: { backTo: this.router.url, backLabel: "Produit" },
        });
    }

    // Nouvelle commande avec ce produit et son fournisseur déjà choisis
    orderProduct() {
        const product = this.data();
        if (!product) return;
        this.router.navigate(["/purchase-orders/new"], {
            queryParams: {
                items: String(product.id),
                ...(product.supplier_id ? { supplierId: product.supplier_id } : {}),
            },
            state: { backTo: this.router.url, backLabel: "Produit" },
        });
    }

    edit() {
        this.form()?.openEdit(this.id()!);
    }

    onSaved() {
        this.product.reload();
        this.stockAlerts.alerts.reload();
    }

    askDelete() {
        this.deleteError.set(null);
        this.confirmDialog().nativeElement.showModal();
    }

    closeConfirm() {
        this.confirmDialog().nativeElement.close();
    }

    onConfirmBackdrop(event: MouseEvent) {
        if (event.target === this.confirmDialog().nativeElement) {
            this.closeConfirm();
        }
    }

    deleteProduct() {
        this.deleting.set(true);
        this.deleteError.set(null);

        this.productService.deleteProduct(this.id()!).subscribe({
            next: () => {
                this.deleting.set(false);
                this.closeConfirm();
                this.stockAlerts.alerts.reload();
                this.router.navigate(["/products"]);
            },
            error: (err: HttpErrorResponse) => {
                this.deleting.set(false);
                this.deleteError.set(err.error?.message ?? "Impossible de supprimer le produit.");
            },
        });
    }
}
