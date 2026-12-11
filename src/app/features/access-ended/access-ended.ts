import { Component, DestroyRef, computed, inject, signal } from "@angular/core";
import { rxResource, takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { Router, RouterLink } from "@angular/router";
import { Observable, of } from "rxjs";

import { AuthService, isAccessClosed } from "../../core/auth/auth.service";
import { PRODUCT_NAME } from "../../core/brand";
import {
    DURATIONS,
    DurationKey,
    PlanKey,
    hasPaymentNumber,
    pricesOf,
} from "../../core/pricing/pricing";
import { ShopSettingsService } from "../../core/shop/shop-settings.service";
import { Icon } from "../../shared/icon/icon";
import { FcfaPipe } from "../../shared/pipes/fcfa.pipe";
import { ExportService } from "../settings/settings-export/export.service";
import { PaySteps } from "../subscription/pay-steps/pay-steps";
import { PayButton } from "../subscription/pay-button/pay-button";
import { PlanPicker } from "../subscription/plan-picker/plan-picker";
import { ShopDatePipe } from "../../shared/pipes/shop-date.pipe";

@Component({
    selector: "app-access-ended",
    imports: [ShopDatePipe, RouterLink, Icon, PaySteps, PayButton, PlanPicker, FcfaPipe],
    templateUrl: "./access-ended.html",
    styleUrls: ["../auth/auth-form.css", "./access-ended.css"],
})
export class AccessEnded {
    protected auth = inject(AuthService);
    private router = inject(Router);
    private exports = inject(ExportService);
    private destroyRef = inject(DestroyRef);

    protected productName = PRODUCT_NAME;
    protected access = this.auth.access;
    protected suspended = computed(() => this.access()?.state === "suspended");
    protected wasPaid = computed(() => this.access()?.lastPeriod === "paid");
    // Compte en trop pendant que la boutique est en Solo : seul l'administrateur principal travaille
    protected teamBlocked = computed(
        () => !this.access()?.blocked && this.access()?.plan?.allowed === false,
    );

    // Prix et numéros de paiement : l'API les donne encore quand l'accès est terminé, mais seulement
    // à l'admin. Un vendeur ne les demande pas : la route lui répondrait par un refus inutile.
    private shop = inject(ShopSettingsService);
    protected pricing = rxResource({
        params: () => this.auth.isAdmin() && !this.teamBlocked(),
        stream: ({ params: isAdmin }) => (isAdmin ? this.shop.getPricing() : of(null)),
    });
    // Le texte qui renvoie vers le support n'apparaît qu'une fois la réponse reçue, pas pendant le chargement
    protected pricingReady = computed(() => this.pricing.hasValue() || !!this.pricing.error());
    protected durations = DURATIONS;
    protected canPay = computed(() => {
        const offer = this.pricing.hasValue() ? this.pricing.value() : null;
        return !!offer && hasPaymentNumber(offer.payment);
    });

    // Paiement en ligne ouvert par le serveur ; la dernière formule de la boutique, au mois, par défaut
    protected online = computed(() => this.pricing.hasValue() && !!this.pricing.value()?.online);
    protected plan = signal<PlanKey>(this.access()?.plan?.chosen ?? "BOUTIQUE");
    protected duration = signal<DurationKey>("month");
    protected price = computed(() => {
        const offer = this.pricing.hasValue() ? this.pricing.value() : null;
        return offer ? pricesOf(offer.prices, this.plan())[this.duration()] : 0;
    });
    protected pricesOf = pricesOf;

    checking = signal(false);
    notice = signal<string | null>(null);
    downloading = signal<"products" | "sales" | null>(null);

    constructor() {
        // L'état a pu changer depuis la connexion (paiement enregistré entre-temps)
        this.check(false);
    }

    // Après un paiement : on relit l'accès et on revient dans la boutique s'il est rouvert
    check(manual = true) {
        this.checking.set(true);
        this.notice.set(null);

        this.auth
            .refreshUser()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.checking.set(false);
                    if (!isAccessClosed(this.access())) {
                        this.router.navigate(["/dashboard"]);
                    } else if (manual) {
                        this.notice.set(
                            "L'accès n'est pas encore rouvert. Si vous venez de payer, réessayez dans quelques minutes.",
                        );
                    }
                },
                error: () => {
                    this.checking.set(false);
                    if (manual) this.notice.set("Impossible de vérifier pour le moment.");
                },
            });
    }

    download(kind: "products" | "sales") {
        const file: Observable<Blob> =
            kind === "products"
                ? this.exports.productsFile("csv")
                : this.exports.salesFile(null, null, "csv");

        this.downloading.set(kind);
        file.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: (blob) => {
                this.downloading.set(null);
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = kind === "products" ? "produits.csv" : "ventes.csv";
                link.click();
                setTimeout(() => URL.revokeObjectURL(url));
            },
            error: () => {
                this.downloading.set(null);
                this.notice.set("Le téléchargement a échoué. Réessayez.");
            },
        });
    }
}
