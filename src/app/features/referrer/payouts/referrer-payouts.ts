import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, computed, inject, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ToastService } from "../../../shared/toast/toast.service";
import { PAYOUT_METHOD_LABELS } from "../../owner/referral/referral.model";
import { ReferrerAuthService } from "../referrer-auth.service";
import { ReferrerService } from "../referrer.service";
import { serverMessage } from "../server-message";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

// Demander un retrait de tout le disponible, et suivre les demandes passées
@Component({
    selector: "app-referrer-payouts",
    imports: [ShopDatePipe, RouterLink, Icon, FcfaPipe],
    templateUrl: "./referrer-payouts.html",
    styleUrls: [
        "../../../shared/dialog/dialog.css",
        "../referrer-space.css",
        "./referrer-payouts.css",
    ],
})
export class ReferrerPayouts {
    protected auth = inject(ReferrerAuthService);
    private referrer = inject(ReferrerService);
    private toast = inject(ToastService);

    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("confirmDialog");

    summary = rxResource({ stream: () => this.referrer.getSummary() });
    payouts = rxResource({ stream: () => this.referrer.getPayouts() });

    protected methodLabels = PAYOUT_METHOD_LABELS;
    busy = signal(false);
    error = signal<string | null>(null);

    // Un nouveau numéro de retrait bloque les retraits quelques heures
    lockedUntil = computed(() => {
        const profile = this.auth.profile();
        const changed = profile?.referrer.payoutPhoneChangedAt;
        if (!profile || !changed) return null;
        const until = new Date(
            new Date(changed).getTime() + profile.rules.phoneLockHours * 3600 * 1000,
        );
        return until > new Date() ? until : null;
    });

    canRequest = computed(() => {
        if (!this.summary.hasValue()) return false;
        const s = this.summary.value();
        const r = this.auth.referrer();
        return (
            !s.openPayout &&
            s.balance.available >= s.minPayout &&
            !!r?.payoutPhone &&
            !this.lockedUntil()
        );
    });

    open() {
        this.error.set(null);
        this.dialog().nativeElement.showModal();
    }

    close() {
        if (!this.busy()) this.dialog().nativeElement.close();
    }

    request() {
        this.busy.set(true);
        this.error.set(null);

        this.referrer.requestPayout().subscribe({
            next: () => {
                this.busy.set(false);
                this.dialog().nativeElement.close();
                this.toast.show("Demande de retrait envoyée");
                this.summary.reload();
                this.payouts.reload();
            },
            error: (err: HttpErrorResponse) => {
                this.busy.set(false);
                this.error.set(serverMessage(err));
            },
        });
    }
}
