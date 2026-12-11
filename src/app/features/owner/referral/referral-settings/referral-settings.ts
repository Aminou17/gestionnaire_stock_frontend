import { Component, computed, inject, input, output, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { Icon } from "../../../../shared/icon/icon";
import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../../../shared/pipes/shop-date.pipe";
import { ToastService } from "../../../../shared/toast/toast.service";
import { ReferrerSignupStatus } from "../../../referrer/referrer-signup-status.service";
import { RateDialog } from "../rate-dialog/rate-dialog";
import { ReferralAdminService } from "../referral-admin.service";
import { PayoutSettings } from "../referral.model";
import { SecureConfirm } from "../secure-confirm/secure-confirm";

// Onglet Réglages : l'inscription libre, le taux des partenaires et l'envoi des retraits,
// en lignes comme les réglages de Stripe. Chaque changement redemande le mot de passe.
@Component({
    selector: "app-referral-settings",
    imports: [Icon, FcfaPipe, ShopDatePipe, RateDialog, SecureConfirm],
    templateUrl: "./referral-settings.html",
    styleUrls: ["../../owner-switch.css", "./referral-settings.css"],
})
export class ReferralSettings {
    private referral = inject(ReferralAdminService);
    private publicStatus = inject(ReferrerSignupStatus);
    private toast = inject(ToastService);

    private confirm = viewChild.required(SecureConfirm);
    private rateDialog = viewChild.required(RateDialog);

    payoutSettings = input<PayoutSettings | null>(null);
    payoutSettingsFailed = input(false);

    payoutSettingsChanged = output<PayoutSettings>();
    retryPayoutSettings = output<void>();

    signup = rxResource({ stream: () => this.referral.getSignupSettings() });

    open = computed(() => this.signup.hasValue() && this.signup.value().open);
    connected = computed(() => !!this.payoutSettings()?.provider);
    auto = computed(() => !!this.payoutSettings()?.auto);

    async toggleSignup() {
        if (!this.signup.hasValue()) return;
        const next = !this.open();

        const saved = await this.confirm().ask({
            title: next ? "Ouvrir l'inscription ?" : "Fermer l'inscription ?",
            text: next
                ? `Les boutons Devenir partenaire apparaissent sur le site. Chacun pourra créer son espace, à ${this.signup.value().rate} % des paiements des 12 premiers mois de chaque boutique.`
                : "Les boutons disparaissent du site. Les partenaires déjà inscrits gardent leur espace.",
            confirmLabel: next ? "Ouvrir" : "Fermer",
            run: (password) => this.referral.setSignupOpen(next, password),
        });
        if (!saved) return;

        this.signup.set(saved);
        this.publicStatus.reload();
        this.toast.show(next ? "Inscription ouverte" : "Inscription fermée");
    }

    async changeSignupRate() {
        if (!this.signup.hasValue()) return;

        const saved = await this.rateDialog().open({
            title: "Part des partenaires",
            text: "Pour tous les partenaires, déjà inscrits ou nouveaux, dès le prochain paiement. Les gains déjà comptés ne changent pas.",
            rate: this.signup.value().rate,
            save: (rate, password) => this.referral.setSignupRate(rate, password),
        });
        if (!saved) return;

        this.signup.set(saved);
        this.publicStatus.reload();
        this.toast.show(`Tous les partenaires : ${saved.rate} %`);
    }

    async toggleAuto() {
        if (!this.connected()) return;
        const next = !this.auto();

        const saved = await this.confirm().ask({
            title: next ? "Envoyer automatiquement ?" : "Arrêter l'envoi automatique ?",
            text: next
                ? "Chaque nouvelle demande part tout de suite sur le numéro du partenaire, sans votre validation. Les frais d'envoi sont à votre charge."
                : "Les nouvelles demandes attendront votre clic sur Envoyer.",
            confirmLabel: next ? "Activer" : "Arrêter",
            run: (password) => this.referral.setPayoutAuto(next, password),
        });
        if (!saved) return;

        this.payoutSettingsChanged.emit(saved);
        this.toast.show(next ? "Envoi automatique activé" : "Envoi automatique arrêté");
    }
}
