import { Component, computed, inject } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { Icon } from "../../../../shared/icon/icon";
import { securityAlerts } from "../security-alert";
import { SecurityService } from "../security.service";
import { ShopDatePipe } from "../../../../shared/pipes/shop-date.pipe";

@Component({
    selector: "app-security-overview",
    imports: [ShopDatePipe, RouterLink, Icon],
    templateUrl: "./security-overview.html",
    styleUrls: ["../security-shared.css", "./security-overview.css"],
})
export class SecurityOverview {
    private security = inject(SecurityService);

    overview = rxResource({ stream: () => this.security.getOverview() });

    // Résumé en une phrase, en tête de page : orange seulement quand c'est vraiment suspect
    status = computed(() => {
        if (!this.overview.hasValue()) return null;
        const data = this.overview.value();
        const reasons = securityAlerts(data);

        if (reasons.length > 0) {
            return { tone: "warn", text: `À surveiller : ${reasons.join(", ")}.` };
        }
        if (data.failedLogins24h > 0) {
            const count = data.failedLogins24h;
            return {
                tone: "ok",
                text: `Rien d'anormal : ${count} échec${count > 1 ? "s" : ""} de connexion en 24 heures, sans acharnement.`,
            };
        }
        return { tone: "ok", text: "Rien d'anormal ces dernières 24 heures." };
    });

    // Hauteur des barres : le jour le plus chargé donne 100 %
    days = computed(() => {
        if (!this.overview.hasValue()) return [];
        const daily = this.overview.value().daily;
        const max = Math.max(1, ...daily.map((d) => d.failed_logins + d.access_denied));

        return daily.map((d) => ({
            ...d,
            total: d.failed_logins + d.access_denied,
            loginsHeight: (d.failed_logins / max) * 100,
            deniedHeight: (d.access_denied / max) * 100,
            // La date est lue à midi pour éviter un décalage de fuseau
            date: new Date(d.day + "T12:00:00"),
        }));
    });

    hasActivity = computed(() => this.days().some((d) => d.total > 0));

    // Part de la boutique la plus visée : barre horizontale
    topShops = computed(() => {
        if (!this.overview.hasValue()) return [];
        const shops = this.overview.value().topShops;
        const max = Math.max(1, ...shops.map((s) => s.failed_logins + s.access_denied));

        return shops.map((s) => ({
            ...s,
            total: s.failed_logins + s.access_denied,
            width: ((s.failed_logins + s.access_denied) / max) * 100,
        }));
    });

    skeletons = [1, 2, 3, 4];
}
