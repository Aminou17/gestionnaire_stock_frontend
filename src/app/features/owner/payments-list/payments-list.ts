import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, effect, inject, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";

import { EmptyState } from "../../../shared/empty-state/empty-state";
import { Icon } from "../../../shared/icon/icon";
import { Pagination, storedPageSize } from "../../../shared/pagination/pagination";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";
import { ToastService } from "../../../shared/toast/toast.service";
import { PasswordConfirm } from "../password-confirm/password-confirm";
import { PaymentRow, PaymentsQuery } from "../referral/referral.model";
import { ReferralAdminService } from "../referral/referral-admin.service";
import { planOf } from "../../../core/pricing/pricing";

type View = "all" | "saaspay" | "manual" | "refunded";

const VIEWS: { id: View; label: string }[] = [
    { id: "all", label: "Tous" },
    { id: "saaspay", label: "En ligne" },
    { id: "manual", label: "À la main" },
    { id: "refunded", label: "Remboursés" },
];

// Tous les paiements d'abonnement reçus, toutes boutiques, comme la liste des paiements de Stripe.
// Rembourser redemande le motif et le mot de passe.
@Component({
    selector: "app-payments-list",
    imports: [
        FormsModule,
        RouterLink,
        EmptyState,
        Icon,
        Pagination,
        FcfaPipe,
        ShopDatePipe,
        PasswordConfirm,
    ],
    templateUrl: "./payments-list.html",
    styleUrls: ["../../../shared/dialog/dialog.css", "../detail-sheet.css", "./payments-list.css"],
})
export class PaymentsList {
    private referral = inject(ReferralAdminService);
    private toast = inject(ToastService);

    private refundDialog = viewChild.required<ElementRef<HTMLDialogElement>>("refundDialog");
    private password = viewChild.required(PasswordConfirm);

    protected views = VIEWS;
    view = signal<View>("all");

    // Ce qui est tapé, et la recherche envoyée une fois la frappe arrêtée
    typed = signal("");
    private search = signal("");

    page = signal(1);
    pageSize = storedPageSize("payments");

    constructor() {
        effect((onCleanup) => {
            const term = this.typed().trim();
            const timer = setTimeout(() => {
                this.search.set(term);
                this.page.set(1);
            }, 300);
            onCleanup(() => clearTimeout(timer));
        });
    }

    payments = rxResource({
        params: (): PaymentsQuery => {
            const view = this.view();
            return {
                page: this.page(),
                pageSize: this.pageSize(),
                source: view === "saaspay" || view === "manual" ? view : null,
                state: view === "refunded" ? "refunded" : null,
                search: this.search(),
            };
        },
        stream: ({ params }) => this.referral.getPayments(params),
    });

    setView(view: string) {
        this.view.set(view as View);
        this.page.set(1);
    }

    setPageSize(size: number) {
        this.pageSize.set(size);
        this.page.set(1);
    }

    // « Boutique, 1 an » : la formule, et la durée d'un paiement en ligne
    whatFor(payment: PaymentRow) {
        const plan = planOf(payment.plan)?.label ?? null;
        const duration = payment.months
            ? payment.months === 12
                ? "1 an"
                : `${payment.months} mois`
            : null;
        return [plan, duration].filter(Boolean).join(", ") || null;
    }

    toneOf(payment: PaymentRow) {
        if (payment.refunded_at) return "danger";
        return payment.source === "saaspay" ? "success" : "neutral";
    }

    // --- petite fenêtre d'un paiement

    private detailDialog = viewChild.required<ElementRef<HTMLDialogElement>>("detailDialog");
    detail = signal<PaymentRow | null>(null);

    openDetail(payment: PaymentRow) {
        this.detail.set(payment);
        this.detailDialog().nativeElement.showModal();
    }

    closeDetail() {
        this.detailDialog().nativeElement.close();
    }

    startRefund(payment: PaymentRow) {
        this.closeDetail();
        this.refunding.set(payment);
        this.reason.set("");
        this.refundError.set(null);
        this.password().reset();
        this.refundDialog().nativeElement.showModal();
    }

    // --- remboursement

    refunding = signal<PaymentRow | null>(null);
    reason = signal("");
    confirmPassword = signal("");
    refundError = signal<string | null>(null);
    busy = signal(false);

    closeRefund() {
        if (!this.busy()) this.refundDialog().nativeElement.close();
    }

    onRefundCancel(event: Event) {
        if (this.busy()) event.preventDefault();
    }

    confirmRefund() {
        const payment = this.refunding();
        const reason = this.reason().trim();
        if (!payment) return;
        if (!reason) {
            this.refundError.set("Indiquez le motif du remboursement.");
            return;
        }
        if (!this.confirmPassword()) {
            this.refundError.set("Entrez votre mot de passe.");
            return;
        }

        this.busy.set(true);
        this.refundError.set(null);

        this.referral.refundPayment(payment.id, reason, this.confirmPassword()).subscribe({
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
                this.payments.reload();
            },
            error: (err: HttpErrorResponse) => {
                this.busy.set(false);
                this.refundError.set(err.error?.message ?? "Impossible de rembourser.");
            },
        });
    }
}
