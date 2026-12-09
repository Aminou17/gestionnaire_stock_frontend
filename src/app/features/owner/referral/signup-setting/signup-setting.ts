import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, linkedSignal, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { rxResource } from "@angular/core/rxjs-interop";
import { firstValueFrom } from "rxjs";

import { ConfirmDialog } from "../../../../shared/confirm-dialog/confirm-dialog";
import { Icon } from "../../../../shared/icon/icon";
import { ReferrerSignupStatus } from "../../../referrer/referrer-signup-status.service";
import { ReferralAdminService } from "../referral-admin.service";

// Inscription libre des partenaires : ouverte, les boutons « Devenir partenaire » apparaissent sur le site
@Component({
    selector: "app-signup-setting",
    imports: [Icon, ConfirmDialog, FormsModule],
    templateUrl: "./signup-setting.html",
    styleUrls: ["../payout-sending/payout-sending.css", "./signup-setting.css"],
})
export class SignupSetting {
    private referral = inject(ReferralAdminService);
    private publicStatus = inject(ReferrerSignupStatus);
    private confirmDialog = viewChild.required(ConfirmDialog);

    settings = rxResource({ stream: () => this.referral.getSignupSettings() });

    saving = signal(false);
    error = signal<string | null>(null);

    open = () => this.settings.hasValue() && this.settings.value().open;

    // Taux donné aux partenaires qui s'inscrivent seuls, affiché sur la page d'inscription
    rate = linkedSignal(() => (this.settings.hasValue() ? this.settings.value().rate : null));
    rateChanged = () => this.settings.hasValue() && this.rate() !== this.settings.value().rate;
    rateValid = () => {
        const rate = this.rate();
        return typeof rate === "number" && rate >= 0 && rate <= 100;
    };
    rateSaved = signal(false);

    async saveRate() {
        const rate = this.rate();
        if (!this.rateValid() || rate === null) {
            this.error.set("Le taux doit être un nombre entre 0 et 100.");
            return;
        }

        this.saving.set(true);
        this.error.set(null);
        this.rateSaved.set(false);

        try {
            this.settings.set(await firstValueFrom(this.referral.setSignupRate(rate)));
            this.publicStatus.reload();
            this.rateSaved.set(true);
        } catch (err) {
            this.error.set(
                (err as HttpErrorResponse).error?.message ??
                    "Le changement n'a pas pu être enregistré. Réessayez.",
            );
        } finally {
            this.saving.set(false);
        }
    }

    async toggle() {
        const next = !this.open();
        const ok = await this.confirmDialog().ask(
            next
                ? {
                      title: "Ouvrir l'inscription des partenaires ?",
                      text: `Les boutons « Devenir partenaire » apparaissent sur le site. Chacun pourra créer son espace et recevoir son code de parrainage, à ${this.rate() ?? 0} % de chaque paiement.`,
                      confirmLabel: "Oui, ouvrir",
                  }
                : {
                      title: "Fermer l'inscription des partenaires ?",
                      text: "Les boutons disparaissent du site. Les partenaires déjà inscrits gardent leur espace.",
                      confirmLabel: "Oui, fermer",
                  },
        );
        if (!ok) return;

        this.saving.set(true);
        this.error.set(null);

        try {
            this.settings.set(await firstValueFrom(this.referral.setSignupOpen(next)));
            this.publicStatus.reload();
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
