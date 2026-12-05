import { Component, computed, inject, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { EARNING_STATES } from "../../owner/referral/referral.model";
import { ReferrerService } from "../referrer.service";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

// Les 12 derniers mois au format AAAA-MM, du plus récent au plus ancien
const lastMonths = (count: number) => {
    const now = new Date();
    return Array.from({ length: count }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const label = d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
        return { value, label: label.charAt(0).toUpperCase() + label.slice(1) };
    });
};

// Chaque paiement d'une boutique donne une ligne : sa part, son état, quand elle devient disponible
@Component({
    selector: "app-referrer-earnings",
    imports: [ShopDatePipe, FcfaPipe],
    templateUrl: "./referrer-earnings.html",
    styleUrls: ["../referrer-space.css", "./referrer-earnings.css"],
})
export class ReferrerEarnings {
    private referrer = inject(ReferrerService);

    protected months = lastMonths(12);
    protected earningStates = EARNING_STATES;
    month = signal<string>("");

    earnings = rxResource({
        params: () => this.month(),
        stream: ({ params }) => this.referrer.getEarnings(params || null),
    });

    // Les gains annulés ne comptent pas
    total = computed(() =>
        this.earnings.hasValue()
            ? this.earnings
                  .value()
                  .filter((e) => e.state !== "CANCELLED")
                  .reduce((sum, e) => sum + e.amount, 0)
            : 0,
    );
}
