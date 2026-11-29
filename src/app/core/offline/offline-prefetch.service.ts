import { Injectable, inject } from "@angular/core";
import { EMPTY, Observable, switchMap } from "rxjs";

import { savedPageSize } from "../../shared/pagination/pagination";
import { AuthService } from "../auth/auth.service";
import { CashSessionService } from "../cash/cash-session.service";
import { CustomerService } from "../customers/customer.service";
import { SaleService } from "../sales/sale.service";
import { CategoryService } from "../stock/category.service";
import { ProductService } from "../stock/product.service";
import { NetworkService } from "./network.service";

// Pas plus d'une préparation toutes les 10 minutes : les forfaits internet sont petits
const EVERY = 10 * 60_000;

// Produits, clients, ventes et caisse sont lisibles hors ligne sans avoir été ouverts : on demande en avance
// la première vue de chaque page, et l'intercepteur des copies garde les réponses sur l'appareil.
@Injectable({ providedIn: "root" })
export class OfflinePrefetchService {
    private auth = inject(AuthService);
    private network = inject(NetworkService);
    private products = inject(ProductService);
    private categories = inject(CategoryService);
    private customers = inject(CustomerService);
    private sales = inject(SaleService);
    private cash = inject(CashSessionService);

    private doneFor: number | null = null;
    private doneAt = 0;

    run() {
        const user = this.auth.user();
        if (!user || this.auth.isOwner() || !this.auth.isRemembered()) return;
        if (!this.network.online()) return;
        if (this.doneFor === user.id && Date.now() - this.doneAt < EVERY) return;

        this.doneFor = user.id;
        this.doneAt = Date.now();

        // Les adresses doivent être celles que les pages demandent à leur ouverture
        const requests: Observable<unknown>[] = [
            this.products.getProducts({
                search: "",
                categoryId: null,
                supplierId: null,
                stockStatus: null,
                status: "active",
                sort: "default",
                page: 1,
                limit: savedPageSize("products"),
            }),
            this.categories.getCategories(),
            ...this.customerViews(),
            this.sales.getSalesPage({
                from: null,
                to: null,
                status: null,
                unpaid: false,
                paymentMethod: null,
                sellerId: null,
                search: "",
                page: 1,
                limit: savedPageSize("sales"),
            }),
            this.cashView(),
        ];

        // Une page refusée (fonction non ouverte à la boutique) ne gêne pas les autres
        for (const request of requests) request.subscribe({ error: () => {} });
    }

    // Les alertes ne sont pas demandées ici : la cloche les charge déjà à chaque ouverture
    private cashView() {
        return this.cash
            .getToday()
            .pipe(switchMap((today) => (today.cash ? this.cash.getSession(today.cash.id) : EMPTY)));
    }

    // La liste, les deux compteurs de ses puces, puis la vue des crédits
    private customerViews() {
        const base = { search: "", status: "active" } as const;
        const view = { ...base, page: 1, limit: savedPageSize("customers") };

        return [
            this.customers.getCustomers({ ...view, unpaid: false, sort: "recent" }),
            this.customers.getCustomers({ ...base, limit: 1 }),
            this.customers.getCustomers({ ...base, unpaid: true, limit: 1 }),
            this.customers.getCustomers({ ...view, unpaid: true, sort: "due" }),
        ];
    }
}
