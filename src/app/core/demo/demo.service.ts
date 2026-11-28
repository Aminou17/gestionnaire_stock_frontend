import { HttpClient, HttpErrorResponse } from "@angular/common/http";
import { Injectable, inject, signal } from "@angular/core";
import { Router } from "@angular/router";
import { forkJoin, timer } from "rxjs";

import { API_URL } from "../api.config";
import { AuthService, LoginResponse } from "../auth/auth.service";
import { ToastService } from "../../shared/toast/toast.service";

// Ajouts du visiteur, gardés s'il choisit "Garder mes ajouts"
export interface DemoAdditions {
    products: number;
    customers: number;
    categories: number;
    suppliers: number;
}

export interface DemoInfo {
    expiresAt: string;
    additions: DemoAdditions;
}

export interface KeepShopData {
    shopName: string;
    adminName: string;
    email: string;
    password: string;
    phone: string;
    country: string;
    keepAdditions: boolean;
}

// L'écran d'attente reste au moins ce temps : les étapes ont le temps de se lire
const MIN_WAIT_MS = 1400;

// "Essayer sans compte" : une boutique d'exemple par visiteur, effacée après 24 h
@Injectable({ providedIn: "root" })
export class DemoService {
    private http = inject(HttpClient);
    private auth = inject(AuthService);
    private router = inject(Router);
    private toast = inject(ToastService);

    // Écran d'attente affiché pendant la création
    starting = signal(false);
    error = signal<string | null>(null);

    // Ouverte par la bannière, depuis n'importe quelle page
    keepOpen = signal(false);

    // website : champ piège rempli seulement par un robot
    start(website = "") {
        if (this.starting()) return;

        this.starting.set(true);
        this.error.set(null);

        const request = this.http.post<LoginResponse>(`${API_URL}/demo`, {
            website,
            // Temps passé sur la page : un robot clique tout de suite
            elapsedMs: Math.round(performance.now()),
        });

        forkJoin([request, timer(MIN_WAIT_MS)]).subscribe({
            next: ([session]) => {
                this.auth.openDemoSession(session);
                this.router.navigate(["/dashboard"]).then(() => this.starting.set(false));
            },
            error: (err: HttpErrorResponse) => {
                this.starting.set(false);
                this.error.set(
                    err.status === 0 || err.status === 502 || err.status === 504
                        ? "Impossible de joindre le serveur. Vérifiez votre connexion."
                        : (err.error?.message ??
                              "La démonstration n'a pas pu démarrer. Réessayez."),
                );
            },
        });
    }

    // Premier produit ajouté dans la démo : on rappelle qu'il sera effacé, une seule fois par démo.
    // Renvoie false hors démo, pour que l'appelant affiche son message habituel.
    remindFirstProduct() {
        const userId = this.auth.user()?.id;
        if (!this.auth.isDemo() || !userId) return false;

        const key = `demoProductReminder-${userId}`;
        if (localStorage.getItem(key)) return false;

        localStorage.setItem(key, "1");
        this.toast.show(
            "Ce produit sera effacé avec la démo. Gardez votre boutique pour le conserver.",
            8000,
            { label: "Garder", run: () => this.keepOpen.set(true) },
        );
        return true;
    }

    info() {
        return this.http.get<DemoInfo>(`${API_URL}/demo`);
    }

    // La boutique devient une vraie boutique ; un code part par e-mail pour se reconnecter
    keep(data: KeepShopData & { website: string; elapsedMs: number }) {
        return this.http.post<{ verificationRequired: true; email: string }>(
            `${API_URL}/demo/convert`,
            data,
        );
    }
}
