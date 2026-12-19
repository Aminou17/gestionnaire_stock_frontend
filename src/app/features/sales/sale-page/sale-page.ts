import { DecimalPipe } from "@angular/common";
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
import { rxResource, takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { firstValueFrom, map } from "rxjs";

import { AuthService } from "../../../core/auth/auth.service";
import { BackState, getBackLink } from "../../../core/back-link";
import { SaleItem, SalePayment, SaleRefund, SaleReturn } from "../../../core/sales/sale.model";
import { SaleService } from "../../../core/sales/sale.service";
import { NetworkService } from "../../../core/offline/network.service";
import { LowStockAlertService } from "../../../core/stock/low-stock-alert.service";
import { SalesSettingsService } from "../../../core/sales/sales-settings.service";
import { formatTicketNumber } from "../../../core/sales/ticket-number";
import { ShopSettingsService } from "../../../core/shop/shop-settings.service";
import { StockMovement } from "../../../core/stock/stock-movement.model";
import { shareReceiptImage } from "../sale-receipt/receipt-image";
import { receiptLink, ticketLinkLink } from "../sale-receipt/receipt-message";
import { SaleReceipt } from "../sale-receipt/sale-receipt";
import { MovementDetail } from "../../stock-movements/movement-detail/movement-detail";
import { PageHeader } from "../../../layout/page-header/page-header";
import { ActionItem, ActionMenu } from "../../../shared/action-menu/action-menu";
import { Avatar } from "../../../shared/avatar/avatar";
import { Icon } from "../../../shared/icon/icon";
import { NeedsNetwork } from "../../../shared/needs-network/needs-network";
import { OfflineEmpty } from "../../../shared/offline-empty/offline-empty";
import { PayChoice, PayDialog } from "../../../shared/pay-dialog/pay-dialog";
import { WhatsappIcon } from "../../../shared/icon/whatsapp-icon";
import { formatInternational, toWhatsAppLink } from "../../../shared/phone";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { QuantityPipe } from "../../../shared/quantity/quantity.pipe";
import { PriceLinePipe } from "../../../shared/quantity/price-line.pipe";
import {
    articleCount,
    formatQuantity,
    isMeasured,
    lineAmount,
    plainQuantity,
    quantityError,
    readQuantity,
    roundQuantity,
} from "../../../shared/quantity/quantity";
import { categoryTone, productInitials } from "../../products/product-look";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

interface TimelineEvent {
    key: string;
    kind: "sale" | "payment" | "return" | "cancel";
    at: string;
    rank: number;
    payment?: SalePayment;
    ret?: SaleReturn;
    refund?: SaleRefund;
    moves: StockMovement[];
}

@Component({
    selector: "app-sale-page",
    imports: [
        QuantityPipe,
        PriceLinePipe,
        WhatsappIcon,
        RouterLink,
        ShopDatePipe,
        DecimalPipe,
        PageHeader,
        Icon,
        Avatar,
        FcfaPipe,
        MovementDetail,
        PayDialog,
        SaleReceipt,
        ActionMenu,
        NeedsNetwork,
        OfflineEmpty,
    ],
    templateUrl: "./sale-page.html",
    styleUrls: ["./sale-page.css", "./sale-page-dialogs.css"],
})
export class SalePage {
    // Pastille de l'article quand le produit n'a pas de photo
    protected initials = productInitials;
    protected tone = categoryTone;

    private saleService = inject(SaleService);
    private stockAlerts = inject(LowStockAlertService);
    private destroyRef = inject(DestroyRef);
    protected auth = inject(AuthService);

    // Vente relue depuis l'appareil sans internet : ticket oui, encaisser ou rembourser non
    private network = inject(NetworkService);
    protected offline = computed(() => !this.network.online());

    back = getBackLink("/sales", "Ventes");

    // La page ouverte depuis ici sait revenir sur cette vente
    private router = inject(Router);
    backState(): BackState {
        return { backTo: this.router.url, backLabel: "Vente" };
    }

    private refundDialog = viewChild.required<ElementRef<HTMLDialogElement>>("refundBox");

    private id = toSignal(
        inject(ActivatedRoute).paramMap.pipe(map((params) => Number(params.get("id")))),
    );

    // Un identifiant qui n'est pas un entier n'est même pas demandé au backend
    validId = computed(() => {
        const id = this.id();
        return id !== undefined && Number.isInteger(id) && id > 0;
    });

    sale = rxResource({
        params: () => (this.validId() ? this.id() : undefined),
        stream: ({ params }) => this.saleService.getSale(params),
    });

    data = computed(() => (this.sale.hasValue() ? this.sale.value() : undefined));

    // Le backend répond 404 pour une vente inexistante ou celle d'un autre employé
    notFound = computed(
        () =>
            !this.validId() || (this.sale.error() as HttpErrorResponse | undefined)?.status === 404,
    );
    errorMessage = computed(() => {
        if (this.notFound()) return "Cette vente est introuvable.";
        const err = this.sale.error() as HttpErrorResponse | undefined;
        return err?.error?.message ?? "Impossible de charger la vente.";
    });

    // Total avant remises, et remises accordées sur la vente
    subtotal = computed(() =>
        (this.data()?.items ?? []).reduce(
            (sum, item) => sum + lineAmount(item.quantity, item.reference_price),
            0,
        ),
    );
    discounts = computed(() =>
        (this.data()?.items ?? []).reduce(
            (sum, item) => sum + lineAmount(item.quantity, item.discount_amount),
            0,
        ),
    );

    saleMoves = computed(() => (this.data()?.movements ?? []).filter((m) => m.type === "SALE"));

    // Montant gardé par le commerce : le total moins ce qui a été rendu
    returned = computed(() => this.data()?.returned_amount ?? 0);
    net = computed(() => (this.data()?.total ?? 0) - this.returned());
    hasReturns = computed(() => this.returned() > 0 && this.data()?.status !== "CANCELLED");

    // État en haut de la fiche, avec les mots des grands logiciels de caisse
    state = computed(() => {
        if (this.data()?.status === "CANCELLED") return "refunded";
        if (this.due() > 0) return "due";
        if (this.hasReturns()) return this.net() === 0 ? "refunded" : "partly-refunded";
        return "paid";
    });
    protected stateLabels = {
        refunded: "Remboursée",
        "partly-refunded": "Remboursée en partie",
        due: "Reste à payer",
        paid: "Payée",
    } as const;

    // Journal : du plus récent au plus ancien, avec le stock rattaché à chaque événement
    timeline = computed<TimelineEvent[]>(() => {
        const sale = this.data();
        if (!sale) return [];

        const adjustments = sale.movements.filter((m) => m.type === "ADJUSTMENT");
        const events: TimelineEvent[] = [
            { key: "sale", kind: "sale", at: sale.created_at, rank: 0, moves: this.saleMoves() },
        ];

        for (const payment of sale.payments) {
            events.push({
                key: `payment-${payment.id}`,
                kind: "payment",
                at: payment.created_at,
                rank: 1,
                payment,
                moves: [],
            });
        }

        // Chaque retour reprend son mouvement de stock (même produit et même quantité)
        for (const row of sale.returns) {
            const index = adjustments.findIndex(
                (m) => m.product_id === row.product_id && m.quantity === row.quantity,
            );
            const moves = index >= 0 ? adjustments.splice(index, 1) : [];
            events.push({
                key: `return-${row.id}`,
                kind: "return",
                at: row.created_at,
                rank: 2,
                ret: row,
                moves,
            });
        }

        if (sale.status === "CANCELLED" && sale.cancelled_at) {
            events.push({
                key: "cancel",
                kind: "cancel",
                at: sale.cancelled_at,
                rank: 3,
                refund: sale.refunds?.find((row) => row.refund_type === "CANCELLATION"),
                moves: adjustments,
            });
        }

        return events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.rank - a.rank);
    });

    // Stock replié quand un événement touche plusieurs produits
    openStock = signal<string[]>([]);

    toggleStock(key: string) {
        this.openStock.update((keys) =>
            keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key],
        );
    }

    // Détail d'un mouvement dans la même fenêtre que la page Mouvements
    private moveDetail = viewChild<MovementDetail>("moveDetail");
    selectedMove = signal<StockMovement | null>(null);

    openMove(movement: StockMovement) {
        this.selectedMove.set(movement);
        this.moveDetail()?.show();
    }

    // en-tête et message du ticket, saisis dans Paramètres
    private shopService = inject(ShopSettingsService);
    private shop = rxResource({ stream: () => this.shopService.getSettings() });
    shopInfo = computed(() => (this.shop.hasValue() ? this.shop.value() : null));

    // Préfixe du numéro de ticket, choisi dans les réglages de vente
    private salesSettingsService = inject(SalesSettingsService);
    private salesSettings = rxResource({ stream: () => this.salesSettingsService.getSettings() });
    ticketPrefix = computed(() =>
        this.salesSettings.hasValue() ? this.salesSettings.value().ticket_prefix : "",
    );

    ticketNumber = computed(() =>
        formatTicketNumber(this.data()?.number ?? "", this.ticketPrefix()),
    );

    // Lien WhatsApp du reçu en texte, prêt dès que le nom du commerce et le préfixe sont connus
    whatsAppReceipt = computed(() => {
        const sale = this.data();
        const shop = this.shopInfo();
        if (!sale || !shop || !this.settingsReady()) return null;
        return receiptLink(
            sale,
            shop.name,
            this.shopService.defaultCountryCode(),
            this.ticketPrefix(),
            shop.receipt_footer ?? "",
        );
    });

    // Ouvre la conversation WhatsApp du client, sans message écrit
    customerWhatsApp = computed(() => {
        const phone = this.data()?.customer_phone;
        return phone ? toWhatsAppLink(phone, this.shopService.defaultCountryCode()) : null;
    });

    // Menu des trois points : envoyer en texte, imprimer, et rembourser pour le propriétaire
    returnMode = signal(false);

    menuItems = computed<ActionItem[]>(() => {
        const items: ActionItem[] = [];
        const link = this.whatsAppReceipt();
        if (link) {
            items.push({ id: "text", label: "Ticket en texte", icon: "whatsapp", href: link });
        }
        items.push({
            id: "print",
            label: "Imprimer",
            icon: "printer",
            disabled: !this.settingsReady(),
        });
        // Retourner un seul produit : le bouton apparaît sur les lignes à ce moment
        if (this.canReturn()) {
            items.push({
                id: "return-mode",
                label: this.returnMode() ? "Terminer le retour" : "Retour d'un produit",
                icon: "undo",
                separated: true,
                disabled: this.offline(),
            });
        }
        if (this.canRefund()) {
            items.push({
                id: "refund",
                label: "Rembourser",
                icon: "undo",
                danger: true,
                separated: !this.canReturn(),
                disabled: this.reloading() || this.offline(),
            });
        }
        return items;
    });

    onPick(id: string) {
        if (id === "print") {
            this.ticketReturn.set(null);
            this.print();
        } else if (id === "return-mode") this.returnMode.set(!this.returnMode());
        else if (id === "refund") this.askRefund();
    }

    private captureBox = viewChild<ElementRef<HTMLElement>>("captureBox");
    sharing = signal(false);
    shareNotice = signal("");
    shareError = signal(false);

    // Ouvre la conversation WhatsApp du client avec l'adresse du ticket, prête à envoyer.
    // sans réseau, l'image du ticket est copiée à la place
    async shareImage() {
        const sale = this.data();
        const shop = this.shopInfo();
        if (!sale || !shop) return;

        this.sharing.set(true);
        this.shareNotice.set("");
        this.shareError.set(false);
        try {
            const { url } = await firstValueFrom(this.saleService.getTicketLink(sale.id));
            const link = ticketLinkLink(sale, this.shopService.defaultCountryCode(), url);
            window.open(link, "_blank", "noopener");
        } catch {
            await this.shareImageFallback();
        } finally {
            this.sharing.set(false);
        }
    }

    private async shareImageFallback() {
        // On photographie le ticket, pas le bloc qui le décale hors de l'écran
        const box = this.captureBox()?.nativeElement.firstElementChild as HTMLElement | null;
        const sale = this.data();
        if (!box || !sale) return;

        try {
            const result = await shareReceiptImage(
                box,
                `Ticket-${this.ticketNumber()}.png`,
                sale.customer_phone,
                this.shopService.defaultCountryCode(),
            );
            if (result === "copied") {
                this.shareNotice.set(
                    "Image copiée, conversation du client ouverte. Collez l'image (Ctrl+V, ou appui long puis Coller).",
                );
            } else if (result === "downloaded") {
                this.shareNotice.set(
                    "Image téléchargée. Glissez-la dans la conversation WhatsApp.",
                );
            }
        } catch {
            this.shareError.set(true);
        }
    }

    // Un ticket sans son en-tête ni son préfixe serait faux : on bloque l'impression plutôt que de l'imprimer
    settingsReady = computed(() => this.shop.hasValue() && this.salesSettings.hasValue());
    settingsFailed = computed(() => !!(this.shop.error() || this.salesSettings.error()));

    retrySettings() {
        this.shop.reload();
        this.salesSettings.reload();
    }

    // Le titre de la page sert de nom au fichier quand on enregistre en PDF
    private ticketDialog = viewChild.required<ElementRef<HTMLDialogElement>>("ticketBox");

    // Ticket affiché et imprimé : celui de la vente, ou celui d'un retour (null : la vente)
    ticketReturn = signal<SaleReturn | null>(null);

    openTicket() {
        this.ticketReturn.set(null);
        this.ticketDialog().nativeElement.showModal();
    }

    // Un retour a son propre ticket : celui de la vente reste tel qu'au jour de la vente
    openReturnTicket(row: SaleReturn) {
        this.ticketReturn.set(row);
        this.ticketDialog().nativeElement.showModal();
    }

    closeTicket() {
        this.ticketDialog().nativeElement.close();
    }

    onTicketBackdrop(event: MouseEvent) {
        if (event.target === this.ticketDialog().nativeElement) this.closeTicket();
    }

    print() {
        const title = document.title;
        document.title = this.ticketReturn()
            ? `Retour-${this.ticketNumber()}`
            : `Ticket-${this.ticketNumber()}`;
        window.print();
        document.title = title;
    }

    itemsCount = computed(() =>
        (this.data()?.items ?? []).reduce(
            (sum, item) => sum + articleCount(item.quantity, item.unit),
            0,
        ),
    );
    // Pendant le rechargement, la vente affichée peut déjà être remboursée
    reloading = computed(() => this.sale.isLoading());
    canRefund = computed(() => this.auth.isAdmin() && this.data()?.status === "ACTIVE");

    // Part du total déjà encaissée, pour la barre de progression
    paidPercent = computed(() => {
        const sale = this.data();
        return sale && sale.total > 0 ? Math.floor((sale.paid_amount / sale.total) * 100) : 0;
    });
    customerPhone = computed(() => {
        const phone = this.data()?.customer_phone;
        return phone ? formatInternational(phone, this.shopService.defaultCountryCode()) : "";
    });

    // Reste à payer d'une vente validée (acompte)
    due = computed(() => {
        const sale = this.data();
        return sale && sale.status === "ACTIVE" ? sale.total - sale.paid_amount : 0;
    });
    // Ce qui sera rendu au client : la part payée en espèces sort du tiroir, le reste se rend hors caisse
    cashPaid = computed(() =>
        (this.data()?.payments ?? [])
            .filter((payment) => payment.payment_method === "CASH")
            .reduce((sum, payment) => sum + payment.amount, 0),
    );
    otherPaid = computed(() => (this.data()?.paid_amount ?? 0) - this.cashPaid());
    // Plusieurs paiements ou un reste : on détaille, sinon le résumé habituel suffit
    showPayments = computed(() => (this.data()?.payments.length ?? 0) > 1 || this.due() > 0);
    canPay = computed(() => this.due() > 0);

    payDialog = viewChild.required<PayDialog>("payBox");
    paying = signal(false);
    payError = signal<string | null>(null);

    askPay() {
        this.payError.set(null);
        this.payDialog().open();
    }

    pay(choice: PayChoice) {
        this.paying.set(true);
        this.payError.set(null);

        this.saleService
            .addPayment(this.id()!, {
                paymentMethod: choice.method,
                amountPaid: choice.amount,
                ...(choice.method === "CASH" ? { amountReceived: choice.received } : {}),
            })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.paying.set(false);
                    this.payDialog().close();
                    this.sale.reload();
                },
                error: (err: HttpErrorResponse) => {
                    this.paying.set(false);
                    this.payError.set(
                        err.error?.message ?? "Impossible d'enregistrer le paiement.",
                    );
                },
            });
    }

    // Retour partiel d'un article d'une vente soldée
    canReturn = computed(
        () => this.auth.isAdmin() && this.data()?.status === "ACTIVE" && this.due() === 0,
    );
    returnDialog = viewChild.required<ElementRef<HTMLDialogElement>>("returnBox");
    returnItem = signal<SaleItem | null>(null);
    returnQuantity = signal<number | null>(1);
    returnReason = signal("");
    returnRefundSource = signal<"CASH" | "OWNER">("CASH");
    returnRestocked = signal(true);
    returning = signal(false);
    returnError = signal<string | null>(null);

    returnable(item: SaleItem) {
        const returned = (this.data()?.returns ?? [])
            .filter((row) => row.product_id === item.product_id)
            .reduce((sum, row) => sum + row.quantity, 0);
        return roundQuantity(item.quantity - returned);
    }

    // Le serveur ne rembourse jamais plus que le montant de la ligne
    returnAmount = computed(() => {
        const item = this.returnItem();
        if (!item) return 0;
        const quantity = this.returnQuantity() ?? 0;
        const paid = (this.data()?.returns ?? [])
            .filter((row) => row.product_id === item.product_id)
            .reduce((sum, row) => sum + row.amount, 0);
        const left = lineAmount(item.quantity, item.unit_price) - paid;
        return quantity === this.returnable(item)
            ? left
            : Math.min(lineAmount(quantity, item.unit_price), left);
    });

    lineTotal(item: SaleItem) {
        return lineAmount(item.quantity, item.unit_price);
    }

    lineDiscount(item: SaleItem) {
        return lineAmount(item.quantity, item.discount_amount);
    }

    measured(item: { unit?: SaleItem["unit"] }) {
        return isMeasured(item.unit);
    }

    // Texte du champ à l'ouverture : la saisie en cours (« 2, ») n'est jamais réécrite
    returnStart = signal("1");

    // 2,5 ou 2.5 pour un produit mesuré, un entier pour une pièce
    readReturnQuantity(input: HTMLInputElement) {
        const value = readQuantity(input.value);
        return value !== null && value > 0 ? value : null;
    }

    askReturn(item: SaleItem) {
        this.returnItem.set(item);
        // Un produit mesuré se rend souvent en entier : la coupe complète est proposée
        this.returnQuantity.set(this.measured(item) ? this.returnable(item) : 1);
        this.returnStart.set(plainQuantity(this.returnQuantity()));
        this.returnReason.set("");
        this.returnRefundSource.set("CASH");
        this.returnRestocked.set(true);
        this.returnError.set(null);
        this.returnDialog().nativeElement.showModal();
    }

    closeReturn() {
        if (this.returning()) return;
        this.returnDialog().nativeElement.close();
    }

    onReturnBackdrop(event: MouseEvent) {
        if (event.target === this.returnDialog().nativeElement) this.closeReturn();
    }

    onReturnCancel(event: Event) {
        if (this.returning()) event.preventDefault();
    }

    confirmReturn() {
        const item = this.returnItem();
        const quantity = this.returnQuantity();
        const reason = this.returnReason().trim();
        if (!item) return;

        if (
            quantity === null ||
            quantity > this.returnable(item) ||
            quantityError(quantity, item.unit ?? "PIECE")
        ) {
            this.returnError.set(
                this.measured(item)
                    ? `Indiquez une quantité jusqu'à ${formatQuantity(this.returnable(item), item.unit)}.`
                    : `La quantité doit être comprise entre 1 et ${this.returnable(item)}.`,
            );
            return;
        }
        if (!reason) {
            this.returnError.set("Le motif du retour est obligatoire.");
            return;
        }

        this.returning.set(true);
        this.returnError.set(null);

        this.saleService
            .returnItem(this.id()!, { productId: item.product_id, quantity, reason,
                refundSource: this.returnRefundSource(), restocked: this.returnRestocked() })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.returning.set(false);
                    this.closeReturn();
                    this.sale.reload();
                },
                error: (err: HttpErrorResponse) => {
                    this.returning.set(false);
                    this.returnError.set(
                        err.error?.message ?? "Impossible d'enregistrer le retour.",
                    );
                },
            });
    }

    reason = signal("");
    refundSource = signal<"CASH" | "OWNER">("CASH");
    refunding = signal(false);
    refundError = signal<string | null>(null);

    askRefund() {
        this.reason.set("");
        this.refundSource.set("CASH");
        this.refundError.set(null);
        this.refundDialog().nativeElement.showModal();
    }

    closeRefund() {
        if (this.refunding()) return;
        this.refundDialog().nativeElement.close();
    }

    onRefundBackdrop(event: MouseEvent) {
        if (event.target === this.refundDialog().nativeElement) {
            this.closeRefund();
        }
    }

    onRefundCancel(event: Event) {
        if (this.refunding()) event.preventDefault();
    }

    refund() {
        const reason = this.reason().trim();
        if (!reason) {
            this.refundError.set("Le motif est obligatoire.");
            return;
        }

        this.refunding.set(true);
        this.refundError.set(null);

        this.saleService
            .cancelSale(this.id()!, reason, this.refundSource())
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.refunding.set(false);
                    this.closeRefund();
                    this.sale.reload();
                    this.stockAlerts.alerts.reload();
                },
                error: (err: HttpErrorResponse) => {
                    this.refunding.set(false);
                    this.refundError.set(
                        err.error?.message ?? "Impossible de rembourser la vente.",
                    );
                },
            });
    }
}
