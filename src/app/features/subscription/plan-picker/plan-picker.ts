import { Component, computed, input, model } from "@angular/core";

import {
    DurationKey,
    PLANS,
    Plan,
    PlanKey,
    Prices,
    durationOf,
    pricesOf,
    savingBadge,
    savingOf,
} from "../../../core/pricing/pricing";
import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";

// Choix de la durée (Mensuel ou Annuel) puis de la formule (Solo ou Pro), avec le prix de chacune.
// Utilisé par la page Abonnement et par la page d'accès terminé.
@Component({
    selector: "app-plan-picker",
    imports: [Icon, FcfaPipe],
    templateUrl: "./plan-picker.html",
    styleUrl: "./plan-picker.css",
})
export class PlanPicker {
    prices = input.required<Prices>();
    recommended = input(false);
    // Formule que le commerce a déjà, marquée sur sa carte
    current = input<PlanKey | null>(null);

    plan = model<PlanKey>("BOUTIQUE");
    duration = model<DurationKey>("month");

    protected plans = PLANS;

    // « 2 mois offerts » sur le bouton Annuel, d'après la formule Pro
    protected yearBadge = computed(() =>
        savingBadge(savingOf(this.prices().boutique, durationOf("year"))),
    );

    price(plan: Plan) {
        return pricesOf(this.prices(), plan.key)[this.duration()];
    }

    // À l'année : le prix ramené au mois
    perMonth(plan: Plan) {
        return Math.round(pricesOf(this.prices(), plan.key).year / 12);
    }

}
