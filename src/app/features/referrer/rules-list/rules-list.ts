import { Component, input } from "@angular/core";

import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ReferralRules } from "../referrer-auth.service";

// Les règles du parrainage, écrites une fois : page d'acceptation et Mon profil
@Component({
    selector: "app-rules-list",
    imports: [FcfaPipe],
    template: `
        @let r = rules();
        <ol class="rules">
            <li>
                <strong>{{ rate() }} % de chaque paiement</strong>
                Vous touchez {{ rate() }} % de tous les paiements d'abonnement des boutiques
                inscrites avec votre code, tant que votre compte est actif.
            </li>
            <li>
                <strong>{{ r.trialBonusDays }} jours d'essai offerts</strong>
                La boutique qui s'inscrit avec votre code reçoit {{ r.trialBonusDays }} jours
                d'essai en plus.
            </li>
            <li>
                <strong>{{ r.pendingDays }} jours d'attente</strong>
                Chaque gain reste en attente {{ r.pendingDays }} jours, puis devient disponible.
            </li>
            <li>
                <strong>Retrait à partir de {{ r.minPayout | fcfa }}</strong>
                Une demande à la fois, versée par Orange Money ou Moov Money sous 3 jours ouvrés,
                avec une référence. Les frais d'envoi sont à notre charge et votre solde n'expire
                pas.
            </li>
            <li>
                <strong>Remboursement</strong>
                Si un paiement est remboursé à la boutique, votre part est retirée de vos gains
                suivants.
            </li>
            <li>
                <strong>Numéro de retrait</strong>
                Le changer demande un code envoyé sur votre e-mail. Les retraits reprennent
                {{ r.phoneLockHours }} heures après.
            </li>
            <li>
                <strong>Changement de taux</strong>
                Un nouveau taux ne compte que pour les paiements suivants, et une baisse est
                annoncée 30 jours avant.
            </li>
            <li>
                <strong>Fraude</strong>
                Inscrire sa propre boutique ou de fausses boutiques entraîne la suspension du compte
                et l'annulation des gains pas encore versés.
            </li>
        </ol>
    `,
    styles: `
        .rules {
            display: grid;
            gap: 12px;
            margin: 0;
            padding: 0 0 0 20px;
            color: var(--text-muted);
            font-size: 14px;
            line-height: 1.5;
        }

        .rules li::marker {
            color: var(--text-muted);
            font-weight: var(--fw-semibold);
        }

        .rules strong {
            display: block;
            color: var(--text);
            font-weight: var(--fw-semibold);
        }
    `,
})
export class RulesList {
    rules = input.required<ReferralRules>();
    // Taux du démarcheur : le sien peut différer du taux habituel
    rate = input.required<number>();
}
