import { HttpClient } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";

import { API_URL } from "../api.config";
import { DurationKey, PlanKey } from "./pricing";

export type CheckoutStatus = "PENDING" | "PAID" | "FAILED";

export interface Checkout {
    reference: string;
    status: CheckoutStatus;
    plan: PlanKey;
    // "quarter" pour les anciens paiements de 3 mois
    duration: DurationKey | "quarter";
    amount: number;
    // Dernier jour d'accès donné par ce paiement, une fois confirmé
    paidUntil: string | null;
    createdAt: string;
    // Faux paiement des essais en local : la page de retour propose de simuler le résultat
    fake: boolean;
}

export interface ShopPayment {
    id: number;
    amount: number;
    // Formule payée ; null pour les paiements d'avant les formules
    plan: PlanKey | null;
    paidUntil: string | null;
    online: boolean;
    createdAt: string;
    refunded: boolean;
}

// Paiement en ligne de l'abonnement : le serveur calcule le montant et renvoie la page du prestataire
@Injectable({ providedIn: "root" })
export class CheckoutService {
    private http = inject(HttpClient);
    private url = `${API_URL}/subscription`;

    start(plan: PlanKey, duration: DurationKey) {
        return this.http.post<{ reference: string; checkoutUrl: string }>(`${this.url}/checkouts`, {
            plan,
            duration,
        });
    }

    get(reference: string) {
        return this.http.get<Checkout>(`${this.url}/checkouts/${encodeURIComponent(reference)}`);
    }

    simulate(reference: string, result: "PAID" | "FAILED") {
        return this.http.post<Checkout>(
            `${this.url}/checkouts/${encodeURIComponent(reference)}/simulate`,
            { result },
        );
    }

    payments() {
        return this.http.get<ShopPayment[]>(`${this.url}/payments`);
    }
}
