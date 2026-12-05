import { HttpErrorResponse } from "@angular/common/http";
import { DatePipe } from "@angular/common";
import { Component, ElementRef, computed, inject, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, RouterLink } from "@angular/router";

import { getBackLink } from "../../../../core/back-link";
import { PageHeader } from "../../../../layout/page-header/page-header";
import { ActionItem, ActionMenu } from "../../../../shared/action-menu/action-menu";
import { copyText } from "../../../../shared/copy-text";
import { Icon } from "../../../../shared/icon/icon";
import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { ToastService } from "../../../../shared/toast/toast.service";
import { PayoutDialog } from "../payout-dialog/payout-dialog";
import {
    EarningState,
    PAYOUT_METHOD_LABELS,
    Payout,
    ReferredShopState,
    fullName,
} from "../referral.model";
import { ReferralAdminService } from "../referral-admin.service";

const SHOP_STATES: Record<ReferredShopState, { label: string; tone: string }> = {
    TRIAL: { label: "En essai", tone: "primary" },
    PAID: { label: "Payée", tone: "success" },
    LATE: { label: "En retard", tone: "warning" },
    STOPPED: { label: "Arrêtée", tone: "neutral" },
};

const EARNING_STATES: Record<EarningState, { label: string; tone: string }> = {
    PENDING: { label: "En attente", tone: "warning" },
    AVAILABLE: { label: "Disponible", tone: "primary" },
    REQUESTED: { label: "Demandé", tone: "violet" },
    PAID: { label: "Versé", tone: "success" },
    CANCELLED: { label: "Annulé", tone: "neutral" },
};

// Fiche d'un démarcheur : son code, ce qu'on lui doit, ses boutiques, ses gains et ses retraits
@Component({
    selector: "app-referrer-page",
    imports: [
        DatePipe,
        FormsModule,
        RouterLink,
        PageHeader,
        ActionMenu,
        Icon,
        FcfaPipe,
        PayoutDialog,
    ],
    templateUrl: "./referrer-page.html",
    styleUrls: ["../../../../shared/dialog/dialog.css", "./referrer-page.css"],
})
export class ReferrerPage {
    protected back = getBackLink("/owner/referrers", "Retour aux démarcheurs");
    private referral = inject(ReferralAdminService);
    private toast = inject(ToastService);
    private id = Number(inject(ActivatedRoute).snapshot.paramMap.get("id"));

    private payoutDialog = viewChild.required(PayoutDialog);
    private rateDialog = viewChild.required<ElementRef<HTMLDialogElement>>("rateDialog");
    private suspendDialog = viewChild.required<ElementRef<HTMLDialogElement>>("suspendDialog");

    detail = rxResource({ stream: () => this.referral.getReferrer(this.id) });

    protected fullName = fullName;
    protected methodLabels = PAYOUT_METHOD_LABELS;
    protected shopStates = SHOP_STATES;
    protected earningStates = EARNING_STATES;

    busy = signal(false);
    error = signal<string | null>(null);
    copied = signal<"code" | "link" | null>(null);

    // Les gains sont nombreux : les 10 derniers, le reste sur demande
    showAllEarnings = signal(false);
    earnings = computed(() => {
        const all = this.detail.hasValue() ? this.detail.value().earnings : [];
        return this.showAllEarnings() ? all : all.slice(0, 10);
    });

    initials = computed(() => {
        if (!this.detail.hasValue()) return "";
        const r = this.detail.value().referrer;
        return ((r.firstName[0] ?? "") + (r.lastName[0] ?? "")).toUpperCase();
    });

    menuItems = computed<ActionItem[]>(() => {
        if (!this.detail.hasValue()) return [];
        const r = this.detail.value().referrer;

        return [
            {
                id: "invite",
                label: r.hasPassword
                    ? "Envoyer un lien de mot de passe"
                    : "Renvoyer le lien d'accueil",
                icon: "mail",
            },
            { id: "rate", label: "Changer le taux", icon: "edit" },
            r.status === "SUSPENDED"
                ? { id: "reactivate", label: "Réactiver", icon: "undo", separated: true }
                : { id: "suspend", label: "Suspendre", icon: "ban", danger: true, separated: true },
        ];
    });

    onMenu(action: string) {
        if (action === "invite") this.resendInvite();
        else if (action === "rate") this.openRate();
        else if (action === "suspend") this.openSuspend();
        else if (action === "reactivate") this.reactivate();
    }

    async copy(what: "code" | "link") {
        if (!this.detail.hasValue()) return;
        const value =
            what === "code" ? this.detail.value().referrer.code : this.detail.value().link;
        if (await copyText(value)) this.copied.set(what);
    }

    private fail(err: HttpErrorResponse, fallback: string) {
        this.busy.set(false);
        this.error.set(err.error?.message ?? fallback);
    }

    resendInvite() {
        this.busy.set(true);
        this.error.set(null);
        this.referral.resendInvite(this.id).subscribe({
            next: (res) => {
                this.busy.set(false);
                this.toast.show(res.message);
            },
            error: (err: HttpErrorResponse) => this.fail(err, "Impossible d'envoyer le lien."),
        });
    }

    // --- taux

    rate = signal<number | null>(null);
    rateError = signal<string | null>(null);

    openRate() {
        this.rate.set(this.detail.hasValue() ? this.detail.value().referrer.commissionRate : 25);
        this.rateError.set(null);
        this.rateDialog().nativeElement.showModal();
    }

    closeRate() {
        if (!this.busy()) this.rateDialog().nativeElement.close();
    }

    saveRate() {
        const rate = Number(this.rate());
        if (!Number.isFinite(rate) || rate < 0 || rate > 100 || this.rate() === null) {
            this.rateError.set("Indiquez un taux entre 0 et 100.");
            return;
        }

        this.busy.set(true);
        this.referral.setRate(this.id, rate).subscribe({
            next: () => {
                this.busy.set(false);
                this.rateDialog().nativeElement.close();
                this.toast.show(`Taux : ${rate} % sur les prochains paiements`);
                this.detail.reload();
            },
            error: (err: HttpErrorResponse) => {
                this.busy.set(false);
                this.rateError.set(err.error?.message ?? "Impossible d'enregistrer le taux.");
            },
        });
    }

    // --- suspension

    fraud = signal(false);
    reason = signal("");
    suspendError = signal<string | null>(null);

    openSuspend() {
        this.fraud.set(false);
        this.reason.set("");
        this.suspendError.set(null);
        this.suspendDialog().nativeElement.showModal();
    }

    closeSuspend() {
        if (!this.busy()) this.suspendDialog().nativeElement.close();
    }

    suspend() {
        const reason = this.reason().trim();
        if (this.fraud() && !reason) {
            this.suspendError.set("Indiquez le motif : il est gardé dans le journal.");
            return;
        }

        this.busy.set(true);
        this.referral.setStatus(this.id, "SUSPENDED", this.fraud(), reason || null).subscribe({
            next: (res) => {
                this.busy.set(false);
                this.suspendDialog().nativeElement.close();
                this.toast.show(
                    res.cancelledAmount > 0
                        ? `Suspendu, ${res.cancelledAmount.toLocaleString("fr-FR")} F de gains annulés`
                        : "Démarcheur suspendu",
                );
                this.detail.reload();
                this.referral.refreshOpenPayouts();
            },
            error: (err: HttpErrorResponse) => {
                this.busy.set(false);
                this.suspendError.set(err.error?.message ?? "Impossible de suspendre.");
            },
        });
    }

    reactivate() {
        this.busy.set(true);
        this.error.set(null);
        this.referral.setStatus(this.id, "ACTIVE").subscribe({
            next: () => {
                this.busy.set(false);
                this.toast.show("Démarcheur réactivé");
                this.detail.reload();
            },
            error: (err: HttpErrorResponse) => this.fail(err, "Impossible de réactiver."),
        });
    }

    // --- retraits

    pay(payout: Payout) {
        this.payoutDialog().open(this.withReferrer(payout), "paid");
    }

    refuse(payout: Payout) {
        this.payoutDialog().open(this.withReferrer(payout), "reject");
    }

    private withReferrer(payout: Payout): Payout {
        const r = this.detail.value()!.referrer;
        return {
            ...payout,
            referrer: { id: r.id, code: r.code, firstName: r.firstName, lastName: r.lastName },
        };
    }

    onPayoutDone(payout: Payout) {
        this.toast.show(payout.status === "PAID" ? "Retrait noté comme versé" : "Retrait refusé");
        this.detail.reload();
    }
}
