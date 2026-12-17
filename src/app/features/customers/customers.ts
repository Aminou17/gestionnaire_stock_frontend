import {
    Component,
    DestroyRef,
    computed,
    effect,
    inject,
    linkedSignal,
    signal,
    untracked,
    viewChild,
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { map } from "rxjs";

import { AuthService } from "../../core/auth/auth.service";
import {
    Customer,
    CustomerPage,
    CustomerSort,
    CustomerStatus,
} from "../../core/customers/customer.model";
import { CustomerService } from "../../core/customers/customer.service";
import { NetworkService } from "../../core/offline/network.service";
import { ShopSettingsService } from "../../core/shop/shop-settings.service";
import { PageHeader } from "../../layout/page-header/page-header";
import { FcfaPipe } from "../../shared/pipes/fcfa.pipe";
import { EmptyState } from "../../shared/empty-state/empty-state";
import { Icon } from "../../shared/icon/icon";
import { WhatsappIcon } from "../../shared/icon/whatsapp-icon";
import { Pagination, storedPageSize } from "../../shared/pagination/pagination";
import { NeedsNetwork } from "../../shared/needs-network/needs-network";
import { OfflineEmpty } from "../../shared/offline-empty/offline-empty";
import { productInitials } from "../products/product-look";
import { CustomerForm } from "./customer-form/customer-form";
import { reminderLink } from "./customer-reminder";
import { ShopDatePipe } from "../../shared/pipes/shop-date.pipe";

const SORTS: { value: CustomerSort; label: string }[] = [
    { value: "recent", label: "Récents" },
    { value: "name", label: "Nom" },
    { value: "spent", label: "Plus gros achats" },
    { value: "due", label: "Plus gros crédits" },
    { value: "oldest_due", label: "Crédits les plus anciens" },
];

@Component({
    selector: "app-customers",
    imports: [
        PageHeader,
        Icon,
        WhatsappIcon,
        EmptyState,
        CustomerForm,
        FcfaPipe,
        ShopDatePipe,
        RouterLink,
        Pagination,
        NeedsNetwork,
        OfflineEmpty,
    ],
    templateUrl: "./customers.html",
    styleUrl: "./customers.css",
})
export class Customers {
    private customerService = inject(CustomerService);
    private router = inject(Router);
    private shop = inject(ShopSettingsService);
    private destroyRef = inject(DestroyRef);
    protected auth = inject(AuthService);

    // Sans internet la liste se relit depuis l'appareil, sans ajout de client
    private network = inject(NetworkService);
    protected offline = computed(() => !this.network.online());

    private customerForm = viewChild.required(CustomerForm);

    protected sorts = SORTS;
    protected initials = productInitials;

    search = signal("");
    status = signal<CustomerStatus>("active");
    unpaid = signal(false);
    sort = signal<CustomerSort>("recent");
    page = signal(1);
    pageSize = storedPageSize("customers");
    filtersOpen = signal(false);

    private searchTimer?: ReturnType<typeof setTimeout>;

    // La liste attend de savoir sur quelle vue ouvrir la page
    private ready = signal(false);
    // Une recherche lancée depuis les crédits porte sur tous les clients, puis on y revient
    private backToDebts = false;

    customers = rxResource({
        params: () =>
            this.ready()
                ? {
                      search: this.search(),
                      status: this.status(),
                      unpaid: this.unpaid(),
                      sort: this.sort(),
                      page: this.page(),
                      limit: this.pageSize(),
                  }
                : undefined,
        stream: ({ params }) => this.customerService.getCustomers(params),
    });

    // Compteurs des deux puces : ils suivent la recherche, pas les autres filtres
    totals = rxResource({
        params: () => ({ search: this.search(), status: this.status() }),
        stream: ({ params }) =>
            this.customerService
                .getCustomers({ ...params, limit: 1 })
                .pipe(map((res) => res.total)),
    });

    unpaidTotals = rxResource({
        params: () => ({ search: this.search(), status: this.status() }),
        stream: ({ params }) =>
            this.customerService
                .getCustomers({ ...params, unpaid: true, limit: 1 })
                .pipe(map((res) => res.total)),
    });

    // Dernière réponse reçue : gardée pendant le chargement de la suivante
    last = linkedSignal<CustomerPage | undefined, CustomerPage | undefined>({
        source: () => (this.customers.hasValue() ? this.customers.value() : undefined),
        computation: (next, previous) => next ?? previous?.value,
    });

    list = computed(() => this.last()?.rows ?? []);

    total = computed(() => this.last()?.total ?? 0);
    dueTotal = computed(() => this.last()?.due_total ?? 0);

    // Lien WhatsApp de la relance, vide sans numéro
    remindLink(customer: Customer) {
        return reminderLink(customer, this.shop.shopName(), this.shop.defaultCountryCode());
    }

    // "depuis N jours" : ancienneté de la plus vieille vente non soldée
    dueSince(customer: Customer) {
        if (!customer.oldest_due_at) return "";

        const days = Math.floor(
            (Date.now() - new Date(customer.oldest_due_at).getTime()) / 86400000,
        );
        if (days <= 0) return "depuis aujourd'hui";

        return `depuis ${days} jour${days > 1 ? "s" : ""}`;
    }

    firstLoad = computed(() => !this.ready() || (this.customers.isLoading() && !this.last()));

    // Le tri par défaut suit la puce : les plus grosses dettes d'abord quand on relance
    defaultSort = computed<CustomerSort>(() => (this.unpaid() ? "due" : "recent"));

    // Filtres choisis dans la fenêtre (hors recherche, puces et tri par défaut), en petites puces
    activeFilters = computed(() => {
        const filters: { key: "status" | "sort"; label: string }[] = [];
        if (this.status() === "inactive") filters.push({ key: "status", label: "Supprimés" });
        // En vue Crédits, les deux puces de tri montrent déjà le choix
        const shownByChips = this.unpaid() && ["due", "oldest_due"].includes(this.sort());
        if (this.sort() !== this.defaultSort() && !shownByChips) {
            filters.push({
                key: "sort",
                label: SORTS.find((sort) => sort.value === this.sort())!.label,
            });
        }
        return filters;
    });

    constructor() {
        const params = inject(ActivatedRoute).snapshot.queryParamMap;
        const restoring = params.get("restore") === "1";
        if (restoring) {
            this.search.set(params.get("search") ?? "");
            const status = params.get("status");
            if (status === "active" || status === "inactive") this.status.set(status);
            this.unpaid.set(params.get("unpaid") === "1");
            const sort = params.get("sort");
            if (SORTS.some((item) => item.value === sort)) this.sort.set(sort as CustomerSort);
            else if (this.unpaid()) this.sort.set("due");
            const page = Number(params.get("page"));
            if (Number.isInteger(page) && page > 0) this.page.set(page);
            this.ready.set(true);
        }

        // La page ouvre sur les crédits dès qu'un client doit de l'argent
        effect(() => {
            if (this.ready()) return;
            if (this.unpaidTotals.hasValue()) {
                const owed = this.unpaidTotals.value() > 0;
                untracked(() => (owed ? this.selectUnpaid(true) : this.ready.set(true)));
            } else if (this.unpaidTotals.error()) {
                this.ready.set(true);
            }
        });
        this.destroyRef.onDestroy(() => clearTimeout(this.searchTimer));
    }

    onSearch(value: string) {
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => {
            this.search.set(value);
            this.page.set(1);
            if (!value.trim()) {
                this.restoreDebts();
            } else if (this.unpaid()) {
                this.selectUnpaid(false);
                this.backToDebts = true;
            }
        }, 300);
    }

    clearSearch() {
        const toDebts = this.backToDebts;
        this.search.set("");
        this.resetFilters();
        if (toDebts) this.selectUnpaid(true);
    }

    private restoreDebts() {
        if (this.backToDebts) this.selectUnpaid(true);
    }

    selectUnpaid(value: boolean) {
        // Un tri choisi à la main est gardé, sinon on suit le tri par défaut de la puce
        const wasDefault =
            this.sort() === this.defaultSort() || (this.unpaid() && this.sort() === "oldest_due");
        this.backToDebts = false;
        this.ready.set(true);
        this.unpaid.set(value);
        if (wasDefault) this.sort.set(this.defaultSort());
        this.page.set(1);
    }

    selectStatus(value: CustomerStatus) {
        this.status.set(value);
        this.page.set(1);
    }

    selectSort(value: CustomerSort) {
        this.sort.set(value);
        this.page.set(1);
    }

    clearFilter(key: "status" | "sort") {
        if (key === "status") this.selectStatus("active");
        else this.selectSort(this.defaultSort());
    }

    resetFilters() {
        this.backToDebts = false;
        this.unpaid.set(false);
        this.status.set("active");
        this.sort.set("recent");
        this.page.set(1);
    }

    // La fenêtre remet tout à zéro, la puce Crédits garde son choix
    resetPanel() {
        this.status.set("active");
        this.sort.set(this.defaultSort());
        this.page.set(1);
    }

    newCustomer() {
        this.customerForm().openNew();
    }

    // Le nouveau client s'ouvre tout de suite : on y ajoute ses ventes ou on le relance
    customerBackState() {
        const queryParams: Record<string, string> = { restore: "1" };
        if (this.search()) queryParams["search"] = this.search();
        if (this.status() !== "active") queryParams["status"] = this.status();
        if (this.unpaid()) queryParams["unpaid"] = "1";
        if (this.sort() !== this.defaultSort()) queryParams["sort"] = this.sort();
        if (this.page() > 1) queryParams["page"] = String(this.page());
        const backTo = this.router.serializeUrl(
            this.router.createUrlTree(["/customers"], { queryParams }),
        );
        return { backTo, backLabel: "Clients" };
    }

    onSaved(customer: Customer) {
        this.router.navigate(["/customers", customer.id], { state: this.customerBackState() });
    }
}
