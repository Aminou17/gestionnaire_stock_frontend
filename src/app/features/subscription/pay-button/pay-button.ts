import { Component, DestroyRef, inject, input, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

import { CheckoutService } from "../../../core/pricing/checkout.service";
import { DurationKey } from "../../../core/pricing/pricing";
import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";

// « Payer » : le serveur prépare le paiement, puis le client part sur la page sécurisée du prestataire.
// Utilisé par la page Abonnement et par la page d'accès terminé.
@Component({
    selector: "app-pay-button",
    imports: [Icon, FcfaPipe],
    template: `
        <button
            type="button"
            class="btn btn-primary pay"
            [disabled]="starting()"
            [attr.aria-busy]="starting()"
            (click)="pay()"
        >
            <app-icon name="lock" [size]="18" />
            {{ starting() ? "Ouverture du paiement…" : label() + " · " + (price() | fcfa) }}
        </button>
        <p class="hint">Orange Money ou Moov Money, sur la page sécurisée de paiement.</p>
        @if (error(); as error) {
            <p class="error" role="alert">{{ error }}</p>
        }
    `,
    styles: `
        :host {
            display: grid;
            gap: 8px;
        }
        .pay {
            width: 100%;
        }
        .hint {
            margin: 0;
            color: var(--text-muted);
            font-size: var(--fs-caption);
            text-align: center;
        }
        .error {
            margin: 0;
            color: var(--danger);
            font-size: var(--fs-small);
        }
    `,
})
export class PayButton {
    private checkout = inject(CheckoutService);
    private destroyRef = inject(DestroyRef);

    duration = input.required<DurationKey>();
    price = input.required<number>();
    // « Prolonger » quand l'accès est déjà payé
    label = input("Payer");

    protected starting = signal(false);
    protected error = signal<string | null>(null);

    pay() {
        this.starting.set(true);
        this.error.set(null);

        this.checkout
            .start(this.duration())
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: ({ checkoutUrl }) => window.location.assign(checkoutUrl),
                error: (err) => {
                    this.starting.set(false);
                    this.error.set(
                        err.error?.message ?? "Le paiement n'a pas pu s'ouvrir. Réessayez.",
                    );
                },
            });
    }
}
