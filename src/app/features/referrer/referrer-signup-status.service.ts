import { HttpClient } from "@angular/common/http";
import { Injectable, inject, signal } from "@angular/core";

import { API_URL } from "../../core/api.config";

// Règles essentielles montrées sur la page Partenariat, avant toute inscription
export interface PublicReferralRules {
    pendingDays: number;
    minPayout: number;
    trialBonusDays: number;
    // Mois pendant lesquels une boutique rapporte, comptés depuis son premier paiement
    commissionMonths: number;
}

interface SignupStatusResponse {
    open: boolean;
    rate?: number;
    rules?: PublicReferralRules;
}

// Inscription libre des partenaires : lue une fois, la page Partenariat propose l'inscription seulement si elle est ouverte
@Injectable({ providedIn: "root" })
export class ReferrerSignupStatus {
    private http = inject(HttpClient);
    private loaded = false;

    // null tant que la réponse n'est pas arrivée
    private _open = signal<boolean | null>(null);

    // Part de chaque paiement des partenaires, choisie par le propriétaire
    readonly rate = signal<number | null>(null);
    readonly rules = signal<PublicReferralRules | null>(null);
    // Serveur injoignable : la page Partenariat propose de réessayer
    readonly failed = signal(false);

    open() {
        return this.state() === true;
    }

    state() {
        if (!this.loaded) this.reload();
        return this._open();
    }

    reload() {
        this.loaded = true;
        this.http.get<SignupStatusResponse>(`${API_URL}/referrer/signup`).subscribe({
            next: (res) => {
                this.rate.set(typeof res.rate === "number" ? res.rate : null);
                this.rules.set(res.rules ?? null);
                this.failed.set(false);
                this._open.set(res.open === true);
            },
            error: () => {
                this._open.set(false);
                this.failed.set(true);
            },
        });
    }
}
