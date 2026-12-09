import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { firstValueFrom } from "rxjs";

import { ConfirmDialog } from "../../../../shared/confirm-dialog/confirm-dialog";
import { Icon } from "../../../../shared/icon/icon";
import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { ReferralAdminService } from "../referral-admin.service";

// Envoi des retraits par le prestataire de paiement : automatique ou d'un clic, avec le solde disponible.
// Sans prestataire branché, les retraits se versent à la main.
@Component({
    selector: "app-payout-sending",
    imports: [Icon, FcfaPipe, ConfirmDialog],
    templateUrl: "./payout-sending.html",
    styleUrl: "./payout-sending.css",
})
export class PayoutSending {
    private referral = inject(ReferralAdminService);
    private confirmDialog = viewChild.required(ConfirmDialog);

    settings = rxResource({ stream: () => this.referral.getPayoutSettings() });

    saving = signal(false);
    error = signal<string | null>(null);

    connected = () => this.settings.hasValue() && this.settings.value().provider !== null;
    auto = () => this.settings.hasValue() && this.settings.value().auto;

    async toggle() {
        const next = !this.auto();
        const ok = await this.confirmDialog().ask(
            next
                ? {
                      title: "Envoyer les retraits automatiquement ?",
                      text: "Chaque nouvelle demande d'un partenaire partira tout de suite sur son numéro, sans votre validation. Les frais d'envoi sont à votre charge.",
                      confirmLabel: "Oui, activer",
                  }
                : {
                      title: "Arrêter l'envoi automatique ?",
                      text: "Les nouvelles demandes attendront votre clic sur « Envoyer ».",
                      confirmLabel: "Oui, arrêter",
                  },
        );
        if (!ok) return;

        this.saving.set(true);
        this.error.set(null);

        try {
            this.settings.set(await firstValueFrom(this.referral.setPayoutAuto(next)));
        } catch (err) {
            this.error.set(
                (err as HttpErrorResponse).error?.message ??
                    "Le changement n'a pas pu être enregistré. Réessayez.",
            );
        } finally {
            this.saving.set(false);
        }
    }
}
