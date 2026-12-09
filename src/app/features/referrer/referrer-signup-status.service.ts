import { HttpClient } from "@angular/common/http";
import { Injectable, inject, signal } from "@angular/core";

import { API_URL } from "../../core/api.config";

// Inscription libre des partenaires : lue une fois, les boutons « Devenir partenaire » s'affichent seulement si elle est ouverte
@Injectable({ providedIn: "root" })
export class ReferrerSignupStatus {
    private http = inject(HttpClient);
    private loaded = false;

    // null tant que la réponse n'est pas arrivée
    private _open = signal<boolean | null>(null);

    // Part de chaque paiement promise aux nouveaux inscrits, choisie par le propriétaire
    readonly rate = signal<number | null>(null);

    open() {
        return this.state() === true;
    }

    state() {
        if (!this.loaded) this.reload();
        return this._open();
    }

    reload() {
        this.loaded = true;
        this.http.get<{ open: boolean; rate?: number }>(`${API_URL}/referrer/signup`).subscribe({
            next: (res) => {
                this.rate.set(typeof res.rate === "number" ? res.rate : null);
                this._open.set(res.open === true);
            },
            error: () => this._open.set(false),
        });
    }
}
