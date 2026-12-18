import { HttpClient, HttpErrorResponse } from "@angular/common/http";
import { Injectable, inject, signal } from "@angular/core";
import { Router } from "@angular/router";
import { forkJoin, timer } from "rxjs";

import { API_URL } from "../api.config";
import { AuthService, LoginResponse } from "../auth/auth.service";
import { ToastService } from "../../shared/toast/toast.service";

// L'écran d'attente reste au moins ce temps : les étapes ont le temps de se lire
const MIN_WAIT_MS = 1400;

// "Essayer sans compte" : un commerce d'exemple par visiteur, effacée après 24 h
@Injectable({ providedIn: "root" })
export class DemoService {
    private http = inject(HttpClient);
    private auth = inject(AuthService);
    private router = inject(Router);
    private toast = inject(ToastService);

    // Écran d'attente affiché pendant la création
    starting = signal(false);
    error = signal<string | null>(null);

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

    // Premier produit ajouté dans la démo : on rappelle que rien ne sera gardé, une seule fois par démo.
    // Renvoie false hors démo, pour que l'appelant affiche son message habituel.
    remindFirstProduct() {
        const userId = this.auth.user()?.id;
        if (!this.auth.isDemo() || !userId) return false;

        const key = `demoProductReminder-${userId}`;
        if (localStorage.getItem(key)) return false;

        localStorage.setItem(key, "1");
        this.toast.show("Démo : vos données ne seront pas conservées. Inscrivez-vous pour retrouver votre espace.", 8000, {
            label: "S'inscrire",
            run: () => this.auth.leaveDemo(),
        });
        return true;
    }
}
