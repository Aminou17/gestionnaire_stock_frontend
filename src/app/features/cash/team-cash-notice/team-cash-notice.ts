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

    // « 1 caisse pas comptée · 2 écarts sans raison »
    details = computed(() => {
        const parts: string[] = [];
        const u = this.uncounted();
        const r = this.noReason();
        if (u > 0) parts.push(`${u} caisse${u > 1 ? "s" : ""} pas comptée${u > 1 ? "s" : ""}`);
        if (r > 0) parts.push(`${r} écart${r > 1 ? "s" : ""} sans raison`);
        return parts.join(" · ");
    });
}
