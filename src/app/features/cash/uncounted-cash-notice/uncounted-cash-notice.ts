import { Component, computed, input, output } from "@angular/core";

import { UncountedSession } from "../../../core/cash/cash.model";
import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";

// Un seul rappel pour tous les jours oubliés : un comptage les règle tous. Il ne bloque rien.
@Component({
    selector: "app-uncounted-cash-notice",
    imports: [Icon],
    templateUrl: "./uncounted-cash-notice.html",
    styleUrl: "./uncounted-cash-notice.css",
})
export class UncountedCashNotice {
    private fcfa = new FcfaPipe();

    session = input.required<UncountedSession>();

    count = output();

    // "depuis hier", ou "depuis 3 jours"
    since = computed(() => {
        const days = this.session().days;
        return days <= 1 ? "depuis hier" : `depuis ${days} jours`;
    });

    // Ce qu'il devrait y avoir aujourd'hui, jours oubliés compris
    details = computed(() => {
        const balance = this.session().balance;
        return balance === null ? "" : `Il devrait y avoir ${this.fcfa.transform(Math.max(0, balance))}`;
    });
}
