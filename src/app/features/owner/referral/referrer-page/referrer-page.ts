import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, computed, inject, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";

import { getBackLink } from "../../../../core/back-link";
import { PageHeader } from "../../../../layout/page-header/page-header";
import { ActionItem, ActionMenu } from "../../../../shared/action-menu/action-menu";
import { copyText } from "../../../../shared/copy-text";
import { Icon } from "../../../../shared/icon/icon";
import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { ToastService } from "../../../../shared/toast/toast.service";
import { PayoutDialog } from "../payout-dialog/payout-dialog";
import {
    EARNING_STATES,
    PAYOUT_METHOD_LABELS,
    Payout,
    ReferrerHistoryEvent,
    SHOP_STATES,
    fullName,
} from "../referral.model";
import { ReferralAdminService } from "../referral-admin.service";
import { ShopDatePipe } from "../../../../shared/pipes/shop-date.pipe";

// Ce que le propriétaire a fait sur ce partenaire, en une phrase
const historyLabel = (event: ReferrerHistoryEvent): string => {
    const d = event.details ?? {};
    const reason = typeof d["reason"] === "string" && d["reason"] ? ` · ${d["reason"]}` : "";

    switch (event.action) {
        case "REFERRER_CREATED":
            return `Compte créé, code ${d["code"] ?? ""}, taux ${d["rate"] ?? ""} %`;
        case "REFERRER_SIGNED_UP":
            return `Inscrit lui-même sur le site, code ${d["code"] ?? ""}`;
        case "REFERRER_INVITE_SENT":
            return "Lien de mot de passe envoyé";
        case "REFERRER_RATE_CHANGED":
            return `Taux changé à ${d["rate"]} %`;
        case "REFERRER_SUSPENDED": {
            const cancelled = Number(d["cancelledAmount"] ?? 0);
            return (
                "Suspendu" +
                (cancelled > 0 ? `, ${cancelled.toLocaleString("fr-FR")} F de gains annulés` : "") +
                reason
            );
        }
        case "REFERRER_REACTIVATED":
            return "Réactivé";
        default:
            return event.action;
    }
};

// Fiche d'un partenaire : son code, ce qu'on lui doit, ses boutiques, ses gains et ses retraits
@Component({
    selector: "app-referrer-page",
    imports: [
        ShopDatePipe,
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
    protected back = getBackLink("/owner/referrers", "Retour aux partenaires");
    private referral = inject(ReferralAdminService);
    private toast = inject(ToastService);
    private router = inject(Router);
    private id = Number(inject(ActivatedRoute).snapshot.paramMap.get("id"));

    private payoutDialog = viewChild.required(PayoutDialog);
    private rateDialog = viewChild.required<ElementRef<HTMLDialogElement>>("rateDialog");
    private purgeDialog = viewChild.required<ElementRef<HTMLDialogElement>>("purgeDialog");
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

    protected historyLabel = historyLabel;

    // Tout ce qu'il a gagné, versé ou non (les gains annulés ne comptent pas)
    totalEarned = computed(() => {
        if (!this.detail.hasValue()) return 0;
        const b = this.detail.value().balance;
        return b.pending + b.available + b.requested + b.paid;
    });

    // Un nouveau numéro de retrait bloque les retraits 48 heures
    payoutLockedUntil = computed(() => {
        if (!this.detail.hasValue()) return null;
        const changed = this.detail.value().referrer.payoutPhoneChangedAt;
        if (!changed) return null;
        const until = new Date(new Date(changed).getTime() + 48 * 3600 * 1000);
        return until > new Date() ? until : null;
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
            { id: "purge", label: "Effacer définitivement", icon: "trash", danger: true },
        ];
    });

    onMenu(action: string) {
        if (action === "invite") this.resendInvite();
        else if (action === "rate") this.openRate();
        else if (action === "suspend") this.openSuspend();
        else if (action === "reactivate") this.reactivate();
        else if (action === "purge") this.askPurge();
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
                        : "Partenaire suspendu",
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

    // --- effacement définitif : trois confirmations, chacune avec un bouton différent

    purgeStep = signal(1);

    askPurge() {
        this.error.set(null);
        this.purgeStep.set(1);
        this.purgeDialog().nativeElement.showModal();
    }

    closePurge() {
        if (this.busy()) return;
        this.purgeDialog().nativeElement.close();
    }

    confirmPurge() {
        if (this.purgeStep() < 3) {
            this.purgeStep.update((step) => step + 1);
            return;
        }

        this.busy.set(true);

        this.referral.purgeReferrer(this.id).subscribe({
            next: () => {
                this.busy.set(false);
                this.purgeDialog().nativeElement.close();
                this.toast.show("Partenaire effacé définitivement");
                this.router.navigate(["/owner/referrers"]);
            },
            error: (err: HttpErrorResponse) => {
                this.fail(err, "Impossible d'effacer le partenaire.");
                this.purgeDialog().nativeElement.close();
            },
        });
    }

    reactivate() {
        this.busy.set(true);
        this.error.set(null);
        this.referral.setStatus(this.id, "ACTIVE").subscribe({
            next: () => {
                this.busy.set(false);
                this.toast.show("Partenaire réactivé");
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
