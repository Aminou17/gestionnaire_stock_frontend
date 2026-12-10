import { HttpClient } from "@angular/common/http";
import { Injectable, inject, signal } from "@angular/core";
import { tap } from "rxjs";

import { API_URL } from "../../../core/api.config";
import {
    CreatedReferrer,
    NewPaymentInput,
    PaymentsPage,
    PaymentsQuery,
    NewReferrerInput,
    Payout,
    PayoutSettings,
    ReferrerSignupSettings,
    PayoutStatus,
    Referrer,
    ReferrerDetail,
    ReferrerRow,
    ReferrerStatus,
    ShopPayment,
    ShopReferrer,
} from "./referral.model";

// Appels du propriétaire pour le parrainage
@Injectable({ providedIn: "root" })
export class ReferralAdminService {
    private http = inject(HttpClient);

    // Demandes de retrait à verser : le menu affiche ce nombre
    readonly openPayouts = signal(0);

    getReferrers() {
        return this.http.get<ReferrerRow[]>(`${API_URL}/platform/referrers`);
    }

    // Effacer, suspendre, changer un taux et tout ce qui touche aux retraits redemandent le mot de passe
    purgeReferrer(id: number, confirmPassword: string) {
        return this.http.delete<void>(`${API_URL}/platform/referrers/${id}`, {
            body: { confirmPassword },
        });
    }

    getReferrer(id: number) {
        return this.http.get<ReferrerDetail>(`${API_URL}/platform/referrers/${id}`);
    }

    createReferrer(input: NewReferrerInput) {
        return this.http.post<CreatedReferrer>(`${API_URL}/platform/referrers`, input);
    }

    resendInvite(id: number) {
        return this.http.post<{ message: string }>(
            `${API_URL}/platform/referrers/${id}/invite`,
            {},
        );
    }

    // cancelUnpaid : fraude, les gains pas encore versés sont annulés (motif obligatoire)
    setStatus(
        id: number,
        status: ReferrerStatus,
        confirmPassword: string,
        cancelUnpaid = false,
        reason: string | null = null,
    ) {
        return this.http.patch<{ referrer: Referrer; cancelledAmount: number }>(
            `${API_URL}/platform/referrers/${id}/status`,
            { status, cancelUnpaid, reason, confirmPassword },
        );
    }

    setRate(id: number, commissionRate: number, confirmPassword: string) {
        return this.http.patch<Referrer>(`${API_URL}/platform/referrers/${id}/rate`, {
            commissionRate,
            confirmPassword,
        });
    }

    getPayouts(status?: PayoutStatus) {
        return this.http
            .get<Payout[]>(`${API_URL}/platform/payouts`, { params: status ? { status } : {} })
            .pipe(
                tap((list) => {
                    if (!status || status === "REQUESTED") {
                        this.openPayouts.set(list.filter((p) => p.status === "REQUESTED").length);
                    }
                }),
            );
    }

    refreshOpenPayouts() {
        this.getPayouts("REQUESTED").subscribe({ error: () => undefined });
    }

    getSignupSettings() {
        return this.http.get<ReferrerSignupSettings>(`${API_URL}/platform/referrer-signup`);
    }

    setSignupOpen(open: boolean, confirmPassword: string) {
        return this.http.put<ReferrerSignupSettings>(`${API_URL}/platform/referrer-signup`, {
            open,
            confirmPassword,
        });
    }

    setSignupRate(rate: number, confirmPassword: string) {
        return this.http.put<ReferrerSignupSettings>(`${API_URL}/platform/referrer-signup`, {
            rate,
            confirmPassword,
        });
    }

    getPayoutSettings() {
        return this.http.get<PayoutSettings>(`${API_URL}/platform/payouts/settings`);
    }

    setPayoutAuto(auto: boolean, confirmPassword: string) {
        return this.http.put<PayoutSettings>(`${API_URL}/platform/payouts/settings`, {
            auto,
            confirmPassword,
        });
    }

    // Envoi par le prestataire : la demande revient PAID, SENDING, ou REQUESTED avec la raison du refus
    sendPayout(id: number, confirmPassword: string) {
        return this.http
            .post<Payout>(`${API_URL}/platform/payouts/${id}/send`, { confirmPassword })
            .pipe(
                tap((payout) => {
                    if (payout.status !== "REQUESTED")
                        this.openPayouts.update((n) => Math.max(0, n - 1));
                }),
            );
    }

    markPaid(id: number, reference: string, confirmPassword: string) {
        return this.http
            .post<Payout>(`${API_URL}/platform/payouts/${id}/paid`, { reference, confirmPassword })
            .pipe(tap(() => this.openPayouts.update((n) => Math.max(0, n - 1))));
    }

    reject(id: number, reason: string, confirmPassword: string) {
        return this.http
            .post<Payout>(`${API_URL}/platform/payouts/${id}/reject`, { reason, confirmPassword })
            .pipe(tap(() => this.openPayouts.update((n) => Math.max(0, n - 1))));
    }

    // --- paiements d'une boutique

    getShopPayments(shopId: number) {
        return this.http.get<ShopPayment[]>(`${API_URL}/shops/${shopId}/payments`);
    }

    // Tous les paiements d'abonnement, filtrés et page par page
    getPayments(query: PaymentsQuery) {
        const params: Record<string, string | number> = {
            page: query.page,
            pageSize: query.pageSize,
        };
        if (query.source) params["source"] = query.source;
        if (query.state) params["state"] = query.state;
        if (query.search) params["q"] = query.search;

        return this.http.get<PaymentsPage>(`${API_URL}/platform/payments`, { params });
    }

    // Noter un paiement et rembourser redemandent le mot de passe
    recordPayment(shopId: number, input: NewPaymentInput, confirmPassword: string) {
        return this.http.post<{ payment: ShopPayment; commission: { amount: number } | null }>(
            `${API_URL}/shops/${shopId}/payments`,
            { ...input, confirmPassword },
        );
    }

    refundPayment(paymentId: number, reason: string, confirmPassword: string) {
        return this.http.post<{ effect: "none" | "cancelled" | "clawback" }>(
            `${API_URL}/platform/payments/${paymentId}/refund`,
            { reason, confirmPassword },
        );
    }

    getShopReferrer(shopId: number) {
        return this.http.get<ShopReferrer>(`${API_URL}/shops/${shopId}/referrer`);
    }

    setShopReferrer(shopId: number, referrerId: number | null, reason: string) {
        return this.http.put<ShopReferrer>(`${API_URL}/shops/${shopId}/referrer`, {
            referrerId,
            reason,
        });
    }
}
