import { Component, computed, input } from "@angular/core";
import { RouterLink } from "@angular/router";

import { Icon } from "../../../shared/icon/icon";

// Pour l'admin, sur l'accueil : des caisses d'autres personnes sont à regarder
@Component({
    selector: "app-team-cash-notice",
    imports: [Icon, RouterLink],
    templateUrl: "./team-cash-notice.html",
    styleUrl: "../uncounted-cash-notice/uncounted-cash-notice.css",
})
export class TeamCashNotice {
    uncounted = input(0);
    noReason = input(0);

    // uncounted : nombre de personnes qui n'ont pas compté (tous leurs jours oubliés se règlent d'un comptage)
    // « 1 personne n'a pas compté · 2 écarts sans raison »
    details = computed(() => {
        const parts: string[] = [];
        const u = this.uncounted();
        const r = this.noReason();
        if (u > 0) parts.push(u > 1 ? `${u} personnes n'ont pas compté` : "1 personne n'a pas compté");
        if (r > 0) parts.push(`${r} écart${r > 1 ? "s" : ""} sans raison`);
        return parts.join(" · ");
    });
}
