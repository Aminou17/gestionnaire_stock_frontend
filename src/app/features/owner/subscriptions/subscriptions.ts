import { Component, computed, inject } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { PageHeader } from "../../../layout/page-header/page-header";
import { EmptyState } from "../../../shared/empty-state/empty-state";
import { Icon } from "../../../shared/icon/icon";
import { WhatsappIcon } from "../../../shared/icon/whatsapp-icon";
import { OwnerShopService } from "../owner-shop.service";
import { PriceHints } from "../price-hints/price-hints";
import { PricingForm } from "../pricing-form/pricing-form";
import { sameNameHints } from "../same-name";
import { SubscriptionsSwitch } from "../subscriptions-switch/subscriptions-switch";
import { Deadline, upcomingDeadlines } from "./deadlines";

// Tout ce qui concerne le paiement des boutiques : l'interrupteur, les échéances à venir,
// la formule et ses prix, et des repères pour fixer ces prix
@Component({
    selector: "app-subscriptions",
    imports: [
        RouterLink,
        PageHeader,
        EmptyState,
        Icon,
        WhatsappIcon,
        PriceHints,
        PricingForm,
        SubscriptionsSwitch,
    ],
    templateUrl: "./subscriptions.html",
    styleUrl: "./subscriptions.css",
})
export class Subscriptions {
    private owner = inject(OwnerShopService);

    shops = rxResource({ stream: () => this.owner.getShops() });

    private all = computed(() => (this.shops.hasValue() ? this.shops.value() : []));

    deadlines = computed(() => upcomingDeadlines(this.all().filter((shop) => !shop.deleted_at)));

    // Deux boutiques du même nom : la ville ou l'administrateur pour les distinguer
    private hints = computed(() => sameNameHints(this.deadlines().map((item) => item.shop)));

    subtitle(item: Deadline) {
        return [item.state.detail, this.hints().get(item.shop.id)].filter(Boolean).join(" · ");
    }
}
