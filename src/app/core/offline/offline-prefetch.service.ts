import { formatDate } from "@angular/common";
import { Injectable, LOCALE_ID, inject } from "@angular/core";
import { EMPTY, Observable, catchError, forkJoin, switchMap } from "rxjs";

import { savedPageSize } from "../../shared/pagination/pagination";
import { AuthService } from "../auth/auth.service";
import { CashMovementService } from "../cash/cash-movement.service";
import { CashSessionService } from "../cash/cash-session.service";
import { CustomerService } from "../customers/customer.service";
import { ReportService } from "../reports/report.service";
import { SaleService } from "../sales/sale.service";
import { CategoryService } from "../stock/category.service";
import { InventoryService } from "../stock/inventory.service";
import { ProductService } from "../stock/product.service";
import { StockEntryService } from "../stock/stock-entry.service";
import { SupplierService } from "../stock/supplier.service";
import { NetworkService } from "./network.service";

// Pas plus d'une préparation toutes les 10 minutes : les forfaits internet sont petits
const EVERY = 10 * 60_000;

// Fiches clients gardées par liste (récents, plus endettés) : la limite des copies est de 150
const CUSTOMER_PAGES = 5;

// Produits, clients, ventes et caisse (plus dépenses et bilan pour l'admin) sont lisibles hors ligne sans avoir été ouverts : on demande en avance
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
    private cashMovements = inject(CashMovementService);
    private reports = inject(ReportService);
    private suppliers = inject(SupplierService);
    private entries = inject(StockEntryService);
    private inventories = inject(InventoryService);
    private locale = inject(LOCALE_ID);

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
            ...(this.auth.isAdmin() ? this.adminViews() : []),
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

    // Dépenses du mois en cours et bilan du jour, les vues ouvertes par défaut
    private adminViews() {
        const today = new Date();
        const day = (date: Date) => formatDate(date, "yyyy-MM-dd", this.locale);
        const from = day(new Date(today.getFullYear(), today.getMonth(), 1));
        const to = day(today);

        return [
            this.cashMovements.getExpenseSummary(from, to),
            this.cashMovements.getMovements({
                type: "EXPENSE",
                from,
                to,
                category: null,
                search: null,
                page: 1,
                limit: savedPageSize("expenses"),
            }),
            this.reports.getBalance({ date: to, from: to, to }),
            this.suppliers.getSuppliers("all"),
            this.suppliers.getSuppliers(),
            this.entries.getEntries({
                from: null,
                to: null,
                supplierId: null,
                page: 1,
                limit: savedPageSize("entries"),
            }),
            this.inventories.getInventories({
                statuses: ["in_progress", "counted"],
                search: "",
                page: 1,
                limit: 20,
            }),
            this.inventories.getInventories({
                statuses: ["applied"],
                search: "",
                page: 1,
                limit: 20,
            }),
        ];
    }

    // La liste, les deux compteurs de ses puces, puis la vue des crédits
    private customerViews() {
        const base = { search: "", status: "active" } as const;
        const view = { ...base, page: 1, limit: savedPageSize("customers") };

        return [
            this.customers
                .getCustomers({ ...view, unpaid: false, sort: "recent" })
                .pipe(switchMap((page) => this.customerPages(page.rows))),
            this.customers.getCustomers({ ...base, limit: 1 }),
            this.customers.getCustomers({ ...base, unpaid: true, limit: 1 }),
            this.customers
                .getCustomers({ ...view, unpaid: true, sort: "due" })
                .pipe(switchMap((page) => this.customerPages(page.rows))),
        ];
    }

    // La fiche, les ventes et les paiements des premiers clients de la liste, pour les ouvrir sans réseau
    private customerPages(rows: { id: number }[]) {
        const pages: Observable<unknown>[] = rows
            .slice(0, CUSTOMER_PAGES)
            .flatMap((customer) => [
                this.customers.getCustomer(customer.id),
                this.customers.getCustomerSales(
                    customer.id,
                    1,
                    savedPageSize("customer-sales", 10),
                ),
                this.customers.getCustomerPayments(customer.id, 5),
            ]);
        return pages.length > 0
            ? forkJoin(pages.map((page) => page.pipe(catchError(() => EMPTY))))
            : EMPTY;
    }
}
