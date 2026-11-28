import { Component, computed, inject, input } from "@angular/core";

import { PaymentInfo } from "../../../core/pricing/pricing";
import { ShopSettingsService } from "../../../core/shop/shop-settings.service";
import { copyText } from "../../../shared/copy-text";
import { Icon } from "../../../shared/icon/icon";
import { formatPhone } from "../../../shared/phone";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ToastService } from "../../../shared/toast/toast.service";

// "Comment payer" en trois étapes : numéro Orange Money ou Moov, motif, prévenir.
// Utilisé par la page Abonnement et par la page d'accès terminé.
@Component({
    selector: "app-pay-steps",
    imports: [Icon, FcfaPipe],
    templateUrl: "./pay-steps.html",
    styleUrl: "./pay-steps.css",
})
export class PaySteps {
    private shop = inject(ShopSettingsService);
    private toast = inject(ToastService);

    payment = input.required<PaymentInfo>();
    // Montant de la durée choisie ; sans lui, la page affiche les prix au-dessus
    price = input<number | null>(null);

    // Les numéros où envoyer l'argent, sans indicatif quand c'est celui de la boutique
    protected methods = computed(() => {
        const payment = this.payment();
        const code = this.shop.defaultCountryCode();

        return [
            { key: "orange", label: "Orange Money", number: payment.orangeMoney },
            { key: "moov", label: "Moov Money", number: payment.moov },
        ]
            .filter((method) => !!method.number)
            .map((method) => ({ ...method, shown: formatPhone(method.number!, code) }));
    });

    // Le numéro de la boutique, à écrire dans le motif : c'est ainsi que le paiement est retrouvé
    protected shopNumber = computed(() => {
        const phone = this.shop.info()?.phone;
        return phone ? formatPhone(phone, this.shop.defaultCountryCode()) : null;
    });

    async copy(text: string) {
        // Sans espaces : c'est ainsi que les applications de paiement l'attendent
        const ok = await copyText(text.replace(/\s/g, ""));
        this.toast.show(ok ? "Numéro copié" : "Copie impossible, recopiez-le à la main");
    }
}
