import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { firstValueFrom } from "rxjs";

import { ConfirmDialog } from "../../../../shared/confirm-dialog/confirm-dialog";
import { Icon } from "../../../../shared/icon/icon";
import { ReferrerSignupStatus } from "../../../referrer/referrer-signup-status.service";
import { ReferralAdminService } from "../referral-admin.service";

// Inscription libre des partenaires : ouverte, les boutons « Devenir partenaire » apparaissent sur le site
@Component({
    selector: "app-signup-setting",
    imports: [Icon, ConfirmDialog],
    templateUrl: "./signup-setting.html",
    styleUrl: "../payout-sending/payout-sending.css",
})
export class SignupSetting {
    private referral = inject(ReferralAdminService);
    private publicStatus = inject(ReferrerSignupStatus);
    private confirmDialog = viewChild.required(ConfirmDialog);

    settings = rxResource({ stream: () => this.referral.getSignupSettings() });

    saving = signal(false);
    error = signal<string | null>(null);

    open = () => this.settings.hasValue() && this.settings.value().open;

    async toggle() {
        const next = !this.open();
        const ok = await this.confirmDialog().ask(
            next
                ? {
                      title: "Ouvrir l'inscription des partenaires ?",
                      text: "Les boutons « Devenir partenaire » apparaissent sur le site. Chacun pourra créer son espace et recevoir son code de parrainage, au taux habituel.",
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
