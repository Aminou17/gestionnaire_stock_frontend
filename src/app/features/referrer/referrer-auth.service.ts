import { HttpClient } from "@angular/common/http";
import { Injectable, computed, inject, signal } from "@angular/core";
import { Router } from "@angular/router";
import { tap } from "rxjs";

import { API_URL } from "../../core/api.config";
import { Referrer } from "../owner/referral/referral.model";

const TOKEN_KEY = "referrerToken";
const BASE = `${API_URL}/referrer`;

// Règles envoyées par l'API : le partenaire les accepte à sa première connexion
export interface ReferralRules {
    version: string;
    rate: number;
    pendingDays: number;
    minPayout: number;
    phoneLockHours: number;
    trialBonusDays: number;
    // Mois pendant lesquels une boutique rapporte, comptés depuis son premier paiement
    commissionMonths: number;
}

export interface ReferrerProfile {
    referrer: Referrer;
    link: string;
    rules: ReferralRules;
    rulesAccepted: boolean;
}

// Session du partenaire, à part de celle des boutiques : son jeton n'ouvre que l'espace partenaire
@Injectable({ providedIn: "root" })
export class ReferrerAuthService {
    private http = inject(HttpClient);
    private router = inject(Router);

    private _token = signal(localStorage.getItem(TOKEN_KEY));
    token = this._token.asReadonly();
    isLoggedIn = computed(() => !!this._token());

    // Lu après la connexion, puis mis à jour par les pages (profil, règles)
    profile = signal<ReferrerProfile | null>(null);
    referrer = computed(() => this.profile()?.referrer ?? null);

    login(email: string, password: string) {
        return this.http
            .post<{ token: string; referrer: Referrer }>(`${BASE}/auth/login`, { email, password })
            .pipe(tap((res) => this.saveToken(res.token)));
    }

    signup(body: {
        firstName: string;
        lastName: string;
        email: string;
        phone: string;
        code: string;
        password: string;
    }) {
        return this.http.post<{ message: string }>(`${BASE}/auth/signup`, body);
    }

    // Code tapé à l'inscription : libre ou déjà pris
    codeAvailable(code: string) {
        return this.http.get<{ code: string | null; available: boolean }>(
            `${BASE}/code-available`,
            { params: { code } },
        );
    }

    verifyEmail(token: string) {
        return this.http.post<{ email: string }>(`${BASE}/auth/verify-email`, { token });
    }

    resendVerification(email: string) {
        return this.http.post<{ message: string }>(`${BASE}/auth/resend-verification`, { email });
    }

    forgotPassword(email: string) {
        return this.http.post<{ message: string }>(`${BASE}/auth/forgot-password`, { email });
    }

    setPassword(token: string, password: string, code?: string) {
        return this.http.post<{ message: string }>(`${BASE}/auth/set-password`, {
            token,
            password,
            ...(code ? { code } : {}),
        });
    }

    loadProfile() {
        return this.http
            .get<ReferrerProfile>(`${BASE}/me`)
            .pipe(tap((profile) => this.profile.set(profile)));
    }

    acceptRules() {
        return this.http
            .post<Referrer>(`${BASE}/rules/accept`, { accepted: true })
            .pipe(
                tap((referrer) =>
                    this.profile.update((p) => (p ? { ...p, referrer, rulesAccepted: true } : p)),
                ),
            );
    }

    updateReferrer(referrer: Referrer) {
        this.profile.update((p) => (p ? { ...p, referrer } : p));
    }

    saveToken(token: string) {
        localStorage.setItem(TOKEN_KEY, token);
        this._token.set(token);
    }

    // Sans redirection : après un nouveau mot de passe, l'ancienne session ne vaut plus rien
    clearSession() {
        localStorage.removeItem(TOKEN_KEY);
        this._token.set(null);
        this.profile.set(null);
    }

    // Mis à vrai par les boutons de déconnexion : la fenêtre de confirmation s'ouvre
    readonly logoutAsked = signal(false);

    logout() {
        this.logoutAsked.set(false);
        this.clearSession();
        this.router.navigate(["/referrer/login"]);
    }
}
