import { Component, computed, inject } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { AuthService } from "../../../core/auth/auth.service";
import { SupportService } from "../../../core/support/support.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { OwnerShopService } from "../owner-shop.service";
import { securityAlerts } from "../security/security-alert";
import { SecurityService } from "../security/security.service";
import { HEALTH_LABELS, HEALTH_TONES } from "../health";
import { OwnedShop } from "../owned-shop.model";
import { sameNameHints } from "../same-name";
import { ShopFilter, ShopStateInfo, shopStateOf } from "../shop-state";

const WATCH_ORDER: Record<ShopFilter, number> = {
    follow_up: 0,
    suspended: 1,
    trial: 2,
    paid: 2,
    free: 3,
    deleted: 3,
};

// Page d'accueil du propriétaire : quatre chiffres et ce qui demande une action.
// Les marges et l'activité détaillées sont dans la page Statistiques
@Component({
    selector: "app-owner-dashboard",
    imports: [RouterLink, PageHeader, Icon, FcfaPipe],
    templateUrl: "./owner-dashboard.html",
    styleUrls: ["../owner-kpis.css", "./owner-dashboard.css"],
})
export class OwnerDashboard {
    protected auth = inject(AuthService);
    protected support = inject(SupportService);

    private owner = inject(OwnerShopService);
    private security = inject(SecurityService);

    shops = rxResource({ stream: () => this.owner.getShops() });
    overview = rxResource({ stream: () => this.security.getOverview() });
    marginReport = rxResource({ stream: () => this.owner.getMargins(30) });
    health = rxResource({ stream: () => this.owner.getHealth() });

    protected redLabel = HEALTH_LABELS.red;
    protected redTone = HEALTH_TONES.red;

    all = computed(() => (this.shops.hasValue() ? this.shops.value() : []));

    // L'état de chaque boutique encore là ; les supprimées ne comptent nulle part sur l'accueil
    private states = computed(() =>
        this.all()
            .filter((shop) => !shop.deleted_at)
            .map((shop) => ({ shop, state: shopStateOf(shop) })),
    );

    // Les mêmes nombres que les filtres de la page Boutiques
    total = computed(() => this.states().length);
    trial = computed(() => this.states().filter(({ state }) => state.filter === "trial").length);
    followUp = computed(
        () => this.states().filter(({ state }) => state.filter === "follow_up").length,
    );

    // Boutiques à regarder : à relancer d'abord, puis suspendues, puis celles dont la fin approche
    toWatch = computed(() =>
        this.states()
            .filter(({ state }) => state.soon || state.state === "suspended")
            .sort((a, b) => WATCH_ORDER[a.state.filter] - WATCH_ORDER[b.state.filter])
            .slice(0, 5),
    );

    // Après les relances : les boutiques presque plus utilisées (santé rouge), sans répéter celles déjà listées
    almostUnused = computed(() => {
        if (!this.health.hasValue()) return [];
        const listed = new Set(this.toWatch().map(({ shop }) => shop.id));

        return this.health
            .value()
            .filter((shop) => shop.health === "red" && !listed.has(shop.shop_id))
            .slice(0, 3);
    });

    // Deux boutiques du même nom : la ville ou l'administrateur pour les distinguer
    private hints = computed(() => sameNameHints(this.states().map(({ shop }) => shop)));

    // Sous le nom : la précision de l'état, sinon l'administrateur
    subtitle(shop: OwnedShop, state: ShopStateInfo) {
        const parts = [this.hints().get(shop.id), state.detail ?? shop.admin_name];
        return parts.filter(Boolean).join(" · ");
    }

    margin = computed(() =>
        this.marginReport.hasValue()
            ? this.marginReport.value().rows.reduce((sum, row) => sum + row.margin, 0)
            : 0,
    );

    // Une phrase sur la sécurité, seulement quand c'est vraiment suspect (même règle que la page Sécurité)
    alerts = computed(() =>
        this.overview.hasValue() ? securityAlerts(this.overview.value()) : [],
    );
}
