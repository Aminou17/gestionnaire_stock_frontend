import { Component, computed, inject, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { PRODUCT_NAME } from "../../../core/brand";
import { copyText } from "../../../shared/copy-text";
import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { EARNING_STATES } from "../../owner/referral/referral.model";
import { ReferrerAuthService } from "../referrer-auth.service";
import { ReferrerService } from "../referrer.service";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

// Accueil : le code à partager, ce qui est retirable, et les derniers gains
@Component({
    selector: "app-referrer-home",
    imports: [ShopDatePipe, RouterLink, Icon, FcfaPipe],
    templateUrl: "./referrer-home.html",
    styleUrls: ["../referrer-space.css", "./referrer-home.css"],
})
export class ReferrerHome {
    protected auth = inject(ReferrerAuthService);
    private referrer = inject(ReferrerService);

    summary = rxResource({ stream: () => this.referrer.getSummary() });

    protected earningStates = EARNING_STATES;
    protected canShare = typeof navigator.share === "function";
    copied = signal<"code" | "link" | null>(null);

    trialBonusDays = computed(() => this.auth.profile()?.rules.trialBonusDays ?? 7);

    // Ce qui manque avant de pouvoir demander un retrait
    missing = computed(() => {
        if (!this.summary.hasValue()) return 0;
        const s = this.summary.value();
        return Math.max(0, s.minPayout - s.balance.available);
    });

    async copy(what: "code" | "link") {
        if (!this.summary.hasValue()) return;
        const s = this.summary.value();
        if (await copyText(what === "code" ? s.code : s.link)) this.copied.set(what);
    }

    // Sur téléphone : la feuille de partage (WhatsApp, SMS)
    share() {
        if (!this.summary.hasValue()) return;
        const s = this.summary.value();
        navigator
            .share({
                title: PRODUCT_NAME,
                text: `Gérez votre boutique avec ${PRODUCT_NAME}. Avec mon code ${s.code}, vous avez ${this.trialBonusDays()} jours d'essai en plus :`,
                url: s.link,
            })
            .catch(() => {});
    }
}
