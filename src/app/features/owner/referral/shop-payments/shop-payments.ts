import { HttpErrorResponse } from "@angular/common/http";
import {
    Component,
    ElementRef,
    computed,
    inject,
    input,
    output,
    signal,
    viewChild,
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { forkJoin } from "rxjs";

import {
    DURATIONS,
    Duration,
    PLANS,
    PlanKey,
    Prices,
    planOf,
    pricesOf,
} from "../../../../core/pricing/pricing";
import { ActionItem, ActionMenu } from "../../../../shared/action-menu/action-menu";
import { AmountInput } from "../../../../shared/amount-input/amount-input";
import { Icon } from "../../../../shared/icon/icon";
import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { ToastService } from "../../../../shared/toast/toast.service";
import { extendedDate } from "../../extend-date";
import { OwnerShopService } from "../../owner-shop.service";
import { ReferrerRow, ShopPayment, fullName } from "../referral.model";
import { ReferralAdminService } from "../referral-admin.service";
import { ShopDatePipe } from "../../../../shared/pipes/shop-date.pipe";
import { PasswordConfirm } from "../../password-confirm/password-confirm";

// Paiements d'abonnement d'une boutique, notés à la main, et son partenaire.
// Un paiement noté ici donne sa part au partenaire ; plus tard le paiement en ligne passera par le même chemin.
@Component({
    selector: "app-shop-payments",
    imports: [
        ShopDatePipe,
        FormsModule,
        RouterLink,
        ActionMenu,
        AmountInput,
        Icon,
        FcfaPipe,
        PasswordConfirm,
    ],
    templateUrl: "./shop-payments.html",
    styleUrls: ["../../../../shared/dialog/dialog.css", "./shop-payments.css"],
})
export class ShopPayments {
    private referral = inject(ReferralAdminService);
    private owner = inject(OwnerShopService);
    private toast = inject(ToastService);

    shopId = input.required<number>();
    // Dernier jour payé de la boutique : la nouvelle date part de là
    paidUntil = input<string | null>(null);
    // Formule actuelle de la boutique, choisie d'avance dans « Noter un paiement »
    plan = input<PlanKey>("BOUTIQUE");
    // La date de fin d'abonnement a changé : la fiche se recharge
    changed = output<void>();

    private payDialog = viewChild.required<ElementRef<HTMLDialogElement>>("payDialog");
    private refundDialog = viewChild.required<ElementRef<HTMLDialogElement>>("refundDialog");
    private referrerDialog = viewChild.required<ElementRef<HTMLDialogElement>>("referrerDialog");

    data = rxResource({
        params: () => this.shopId(),
        stream: ({ params }) =>
            forkJoin({
                payments: this.referral.getShopPayments(params),
                referrer: this.referral.getShopReferrer(params),
            }),
    });

    protected fullName = fullName;
    protected durations = DURATIONS;
    protected plans = PLANS;
    protected planLabel = (key: PlanKey | null) => planOf(key)?.label ?? null;

    // Les 5 derniers paiements, le reste sur demande
    showAll = signal(false);
    payments = computed(() => {
        const all = this.data.hasValue() ? this.data.value().payments : [];
        return this.showAll() ? all : all.slice(0, 5);
    });
    total = computed(() => (this.data.hasValue() ? this.data.value().payments.length : 0));

    busy = signal(false);

    paymentItems: ActionItem[] = [
        { id: "refund", label: "Rembourser", icon: "undo", danger: true },
    ];

    // --- noter un paiement

    payPlan = signal<PlanKey>("BOUTIQUE");
    duration = signal<Duration | null>(null);
    amount = signal<number | null>(null);
    until = signal("");
    reference = signal("");
    note = signal("");
    payError = signal<string | null>(null);
    payPassword = signal("");
    private prices: Prices | null = null;

    // Prix de la formule et de la durée choisies, une fois les prix lus
    private priceFor(duration: Duration | null) {
        return this.prices && duration ? pricesOf(this.prices, this.payPlan())[duration.key] : null;
    }

    // months : durée choisie d'avance (boutons +1 mois, +1 an de la carte Abonnement)
    openPay(months: number | null = null) {
        this.payPlan.set(this.plan());
        this.duration.set(null);
        this.amount.set(null);
        this.until.set("");
        this.reference.set("");
        this.note.set("");
        this.payError.set(null);
        this.payPassword.set("");
        this.payDialog().nativeElement.showModal();

        // Les prix de la formule préremplissent le montant
        const preset = DURATIONS.find((d) => d.months === months) ?? null;
        if (preset) this.until.set(extendedDate(this.paidUntil(), preset.months));
        this.duration.set(preset);

        this.owner.getPricing().subscribe({
            next: (pricing) => {
                this.prices = pricing.prices;
                if (preset && this.amount() === null) this.amount.set(this.priceFor(preset));
            },
            error: () => undefined,
        });
    }

    pick(duration: Duration) {
        this.duration.set(duration);
        this.amount.set(this.priceFor(duration) ?? this.amount());
        this.until.set(extendedDate(this.paidUntil(), duration.months));
    }

    pickPlan(plan: PlanKey) {
        this.payPlan.set(plan);
        this.amount.set(this.priceFor(this.duration()) ?? this.amount());
    }

    closePay() {
        if (!this.busy()) this.payDialog().nativeElement.close();
    }

    savePayment() {
        const amount = this.amount();
        if (!amount || amount <= 0) {
            this.payError.set("Indiquez le montant reçu.");
            return;
        }
        if (!this.payPassword()) {
            this.payError.set("Entrez votre mot de passe.");
            return;
        }

        this.busy.set(true);
        this.payError.set(null);

        this.referral
            .recordPayment(
                this.shopId(),
                {
                    amount,
                    plan: this.payPlan(),
                    paidUntil: this.until() || null,
                    reference: this.reference().trim() || null,
                    note: this.note().trim() || null,
                },
                this.payPassword(),
            )
            .subscribe({
                next: (res) => {
                    this.busy.set(false);
                    this.payDialog().nativeElement.close();
                    const share = res.commission
                        ? `, ${res.commission.amount.toLocaleString("fr-FR")} F pour le partenaire`
                        : "";
                    this.toast.show(`Paiement noté${share}`);
                    this.data.reload();
                    if (this.until()) this.changed.emit();
                },
                error: (err: HttpErrorResponse) => {
                    this.busy.set(false);
                    this.payError.set(err.error?.message ?? "Impossible de noter le paiement.");
                },
            });
    }

    // --- remboursement

    refunding = signal<ShopPayment | null>(null);
    refundReason = signal("");
    refundError = signal<string | null>(null);
    refundPassword = signal("");

    onPaymentMenu(action: string, payment: ShopPayment) {
        if (action !== "refund") return;
        this.refunding.set(payment);
        this.refundReason.set("");
        this.refundError.set(null);
        this.refundPassword.set("");
        this.refundDialog().nativeElement.showModal();
    }

    closeRefund() {
        if (!this.busy()) this.refundDialog().nativeElement.close();
    }

    confirmRefund() {
        const payment = this.refunding();
        const reason = this.refundReason().trim();
        if (!payment) return;
        if (!reason) {
            this.refundError.set("Indiquez le motif du remboursement.");
            return;
        }
        if (!this.refundPassword()) {
            this.refundError.set("Entrez votre mot de passe.");
            return;
        }

        this.busy.set(true);
        this.refundError.set(null);

        this.referral.refundPayment(payment.id, reason, this.refundPassword()).subscribe({
            next: (res) => {
                this.busy.set(false);
                this.refundDialog().nativeElement.close();
                const effects = {
                    none: "Paiement remboursé",
                    cancelled: "Paiement remboursé, part du partenaire annulée",
                    clawback:
                        "Paiement remboursé, la part déjà versée sera reprise sur ses prochains gains",
                };
                this.toast.show(effects[res.effect]);
                this.data.reload();
            },
            error: (err: HttpErrorResponse) => {
                this.busy.set(false);
                this.refundError.set(err.error?.message ?? "Impossible de rembourser.");
            },
        });
    }

    // --- partenaire de la boutique

    referrers = signal<ReferrerRow[]>([]);
    chosen = signal<string>("");
    referrerReason = signal("");
    referrerError = signal<string | null>(null);

    openReferrer() {
        const current = this.data.hasValue() ? this.data.value().referrer.referrer : null;
        this.chosen.set(current ? String(current.id) : "");
        this.referrerReason.set("");
        this.referrerError.set(null);
        this.referrerDialog().nativeElement.showModal();

        this.referral.getReferrers().subscribe({
            next: (rows) => this.referrers.set(rows),
            error: () => this.referrerError.set("Impossible de charger les partenaires."),
        });
    }

    closeReferrer() {
        if (!this.busy()) this.referrerDialog().nativeElement.close();
    }

    saveReferrer() {
        const reason = this.referrerReason().trim();
        if (!reason) {
            this.referrerError.set("Indiquez le motif : il est gardé dans le journal.");
            return;
        }

        this.busy.set(true);
        this.referrerError.set(null);

        const id = this.chosen() ? Number(this.chosen()) : null;
        this.referral.setShopReferrer(this.shopId(), id, reason).subscribe({
            next: () => {
                this.busy.set(false);
                this.referrerDialog().nativeElement.close();
                this.toast.show(id ? "Partenaire changé" : "Partenaire retiré");
                this.data.reload();
            },
            error: (err: HttpErrorResponse) => {
                this.busy.set(false);
                this.referrerError.set(err.error?.message ?? "Impossible d'enregistrer.");
            },
        });
    }

    dayLabel(date: string) {
        return new Date(`${date}T00:00:00`).toLocaleDateString("fr-FR", {
            day: "numeric",
            month: "long",
            year: "numeric",
        });
    }
}
