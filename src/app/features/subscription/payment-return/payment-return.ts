import { Component, DestroyRef, OnDestroy, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";

import { AuthService } from "../../../core/auth/auth.service";
import { Checkout, CheckoutService } from "../../../core/pricing/checkout.service";
import { ShopSettingsService } from "../../../core/shop/shop-settings.service";
import { DURATIONS, planOf } from "../../../core/pricing/pricing";
import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

// Tant que le paiement attend, on redemande toutes les 3 secondes, pendant 3 minutes au plus
const POLL_MS = 3000;
const POLL_MAX = 60;

// Le client revient ici après la page du prestataire : on attend la confirmation du serveur
@Component({
    selector: "app-payment-return",
    imports: [Icon, FcfaPipe, ShopDatePipe],
    templateUrl: "./payment-return.html",
    styleUrls: ["../../auth/auth-form.css", "./payment-return.css"],
})
export class PaymentReturn implements OnDestroy {
    private checkouts = inject(CheckoutService);
    private auth = inject(AuthService);
    private shop = inject(ShopSettingsService);
    private router = inject(Router);
    private destroyRef = inject(DestroyRef);

    private reference = inject(ActivatedRoute).snapshot.queryParamMap.get("ref") ?? "";
    private timer: ReturnType<typeof setTimeout> | undefined;
    private polls = 0;

    protected checkout = signal<Checkout | null>(null);
    protected notFound = signal(false);
    // Plus de 3 minutes sans réponse : on arrête d'attendre à l'écran
    protected slow = signal(false);
    protected busy = signal(false);

    protected durationLabel = computed(() => {
        const checkout = this.checkout();
        const duration = DURATIONS.find((d) => d.key === checkout?.duration)?.label ?? "";
        const plan = planOf(checkout?.plan)?.label;
        // « formule Boutique, 1 an »
        return plan ? `formule ${plan}, ${duration}` : duration;
    });

    constructor() {
        if (!this.reference) {
            this.notFound.set(true);
            return;
        }
        this.load();
    }

    ngOnDestroy() {
        clearTimeout(this.timer);
    }

    private load() {
        this.checkouts
            .get(this.reference)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (checkout) => this.show(checkout),
                error: (err) => {
                    if (err.status === 404) this.notFound.set(true);
                    else this.wait();
                },
            });
    }

    private show(checkout: Checkout) {
        this.checkout.set(checkout);
        this.busy.set(false);

        if (checkout.status === "PENDING") this.wait();
        // L'accès a changé : la boutique se rouvre sans se reconnecter
        if (checkout.status === "PAID") {
            this.auth.refreshUser().subscribe({
                next: () => this.shop.refresh(),
                error: () => {},
            });
        }
    }

    private wait() {
        clearTimeout(this.timer);
        if (this.polls >= POLL_MAX) {
            this.slow.set(true);
            return;
        }
        this.polls += 1;
        this.timer = setTimeout(() => this.load(), POLL_MS);
    }

    checkAgain() {
        this.slow.set(false);
        this.polls = 0;
        this.load();
    }

    simulate(result: "PAID" | "FAILED") {
        this.busy.set(true);
        clearTimeout(this.timer);
        this.checkouts
            .simulate(this.reference, result)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (checkout) => this.show(checkout),
                // Le faux paiement a échoué : on reprend l'attente normale
                error: () => {
                    this.busy.set(false);
                    this.load();
                },
            });
    }

    // Réessayer depuis la bonne page : l'abonnement, ou la page d'accès terminé si la boutique est fermée
    retry() {
        this.router.navigate([this.auth.access()?.blocked ? "/access-ended" : "/subscription"]);
    }

    goToShop() {
        this.router.navigate(["/dashboard"]);
    }
}
