import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, computed, inject, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { Icon } from "../../../shared/icon/icon";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";
import { ToastService } from "../../../shared/toast/toast.service";
import { OwnerShopService } from "../owner-shop.service";
import { PasswordConfirm } from "../password-confirm/password-confirm";

// Interrupteur des paiements, dans Réglages > Paiement des abonnements : éteint, le logiciel est gratuit et la page Abonnement
// n'existe pas pour les boutiques. Chaque changement redemande le mot de passe.
@Component({
    selector: "app-subscriptions-switch",
    imports: [ShopDatePipe, Icon, PasswordConfirm],
    templateUrl: "./subscriptions-switch.html",
    styleUrls: [
        "../../../shared/dialog/dialog.css",
        "../owner-switch.css",
        "../settings/settings-rows.css",
        "./subscriptions-switch.css",
    ],
})
export class SubscriptionsSwitch {
    private owner = inject(OwnerShopService);
    private toast = inject(ToastService);

    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");
    private password = viewChild.required(PasswordConfirm);

    state = rxResource({ stream: () => this.owner.getSubscriptions() });

    enabled = computed(() => (this.state.hasValue() ? this.state.value().enabled : false));

    saving = signal(false);
    error = signal<string | null>(null);
    confirmPassword = signal("");

    ask() {
        if (!this.state.hasValue()) return;
        this.error.set(null);
        this.password().reset();
        this.dialog().nativeElement.showModal();
        this.password().focus();
    }

    close() {
        if (!this.saving()) this.dialog().nativeElement.close();
    }

    onCancel(event: Event) {
        if (this.saving()) event.preventDefault();
    }

    confirm() {
        if (!this.confirmPassword()) {
            this.error.set("Entrez votre mot de passe.");
            return;
        }

        const next = !this.enabled();
        this.saving.set(true);
        this.error.set(null);

        this.owner.setSubscriptions(next, this.confirmPassword()).subscribe({
            next: (saved) => {
                this.saving.set(false);
                this.state.set(saved);
                this.dialog().nativeElement.close();
                this.toast.show(next ? "Paiements ouverts" : "Paiements coupés");
            },
            error: (err: HttpErrorResponse) => {
                this.saving.set(false);
                this.error.set(err.error?.message ?? "Le changement n'a pas pu être enregistré.");
            },
        });
    }
}
