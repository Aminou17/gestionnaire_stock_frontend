import { HttpClient } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";

import { API_URL } from "../../core/api.config";
import {
    Earning,
    Payout,
    PayoutMethod,
    ReferredShop,
    Referrer,
    ReferrerBalance,
} from "../owner/referral/referral.model";

const BASE = `${API_URL}/referrer`;

export interface ReferrerSummary {
    code: string;
    link: string;
    balance: ReferrerBalance;
    minPayout: number;
    openPayout: Payout | null;
    recent: Earning[];
    shopsCount: number;
}

export interface ProfileInput {
    firstName: string;
    lastName: string;
    phone: string;
}

// Données de l'espace démarcheur : jamais rien des ventes des boutiques
@Injectable({ providedIn: "root" })
export class ReferrerService {
    private http = inject(HttpClient);

    getSummary() {
        return this.http.get<ReferrerSummary>(`${BASE}/summary`);
    }

    getShops() {
        return this.http.get<ReferredShop[]>(`${BASE}/shops`);
    }

    // month au format AAAA-MM, ou null pour tous les gains
    getEarnings(month: string | null) {
        const params: Record<string, string> = month ? { month } : {};
        return this.http.get<Earning[]>(`${BASE}/earnings`, { params });
    }

    getPayouts() {
        return this.http.get<Payout[]>(`${BASE}/payouts`);
    }

    requestPayout() {
        return this.http.post<Payout>(`${BASE}/payouts`, {});
    }

    updateProfile(data: ProfileInput) {
        return this.http.put<Referrer>(`${BASE}/me`, data);
    }

    // Renvoie un nouveau jeton : les autres appareils sont déconnectés
    changePassword(currentPassword: string, newPassword: string) {
        return this.http.put<{ token: string }>(`${BASE}/password`, {
            currentPassword,
            newPassword,
        });
    }

    // Un code à 6 chiffres part sur l'e-mail du démarcheur
    requestPayoutPhone(method: PayoutMethod, phone: string) {
        return this.http.post<{ sentTo: string; expiresInMinutes: number }>(
            `${BASE}/payout-phone`,
            { method, phone },
        );
    }

    confirmPayoutPhone(code: string) {
        return this.http.post<Referrer>(`${BASE}/payout-phone/confirm`, { code });
    }

    // Public : vérifie le code tapé à l'inscription d'une boutique
    checkCode(code: string) {
        return this.http.get<{ valid: boolean; code: string | null; trialBonusDays: number }>(
            `${BASE}/code-check`,
            { params: { code } },
        );
    }
}
