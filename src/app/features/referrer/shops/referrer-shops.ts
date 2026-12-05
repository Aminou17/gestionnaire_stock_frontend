import { Component, computed, inject } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { SHOP_STATES } from "../../owner/referral/referral.model";
import { ReferrerService } from "../referrer.service";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

// Les boutiques inscrites avec son code : leur état d'abonnement et ce qu'elles lui ont rapporté, rien de leurs ventes
@Component({
    selector: "app-referrer-shops",
    imports: [ShopDatePipe, FcfaPipe],
    templateUrl: "./referrer-shops.html",
    styleUrl: "../referrer-space.css",
})
export class ReferrerShops {
    private referrer = inject(ReferrerService);

    shops = rxResource({ stream: () => this.referrer.getShops() });
    protected shopStates = SHOP_STATES;

    paidCount = computed(() =>
        this.shops.hasValue() ? this.shops.value().filter((s) => s.state === "PAID").length : 0,
    );
    totalEarned = computed(() =>
        this.shops.hasValue() ? this.shops.value().reduce((sum, s) => sum + s.earned, 0) : 0,
    );
}
