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
                <strong>{{ rate() }} % pendant {{ r.commissionMonths }} mois</strong>
                Vous touchez {{ rate() }} % des paiements d'abonnement des entreprises inscrites
                avec votre code, pendant leurs {{ r.commissionMonths }} premiers mois comptés depuis leur
                premier paiement, tant que votre compte est actif.
            </li>
            <li>
                <strong>{{ r.trialBonusDays }} jours d'essai offerts</strong>
                L'entreprise qui s'inscrit avec votre code reçoit {{ r.trialBonusDays }} jours
                d'essai en plus.
            </li>
            <li>
                <strong>Gain disponible tout de suite</strong>
                Dès que le paiement de l'abonnement est confirmé, votre commission est disponible.
            </li>
            <li>
                <strong>Retrait à partir de {{ r.minPayout | fcfa }}</strong>
                Une demande à la fois, versée par Mobile Money sous 3 jours ouvrés, avec une
                référence. Votre solde n'expire pas.
            </li>
            <li>
                <strong>Numéro de retrait</strong>
                Le changer demande un code envoyé sur votre e-mail. Les retraits reprennent
                {{ r.phoneLockHours }} heures après.
            </li>
            <li>
                <strong>Changement de taux</strong>
                Un nouveau taux compte pour les paiements suivants. Les gains déjà comptés ne
                changent pas.
            </li>
            <li>
                <strong>Fraude</strong>
                Utiliser son propre compte ou créer de faux comptes entraîne la suspension du compte
                et l'annulation des gains pas encore versés.
            </li>
        </ol>
    `,
    styles: `
        /* Numéros dans une pastille en dégradé, à la place des puces grises */
        .rules {
            display: grid;
            gap: 14px;
            margin: 0;
            padding: 0;
            list-style: none;
            counter-reset: rule;
            color: var(--text-muted);
            font-size: 14px;
            line-height: 1.5;
        }

        .rules li {
            position: relative;
            padding-left: 38px;
            counter-increment: rule;
        }

        .rules li::before {
            content: counter(rule);
            position: absolute;
            top: 0;
            left: 0;
            display: grid;
            place-items: center;
            width: 26px;
            height: 26px;
            border-radius: 50%;
            background: linear-gradient(135deg, #3b82f6, #8b5cf6);
            box-shadow: 0 4px 10px -4px rgba(99, 102, 241, 0.6);
            color: #fff;
            font-size: 12px;
            font-weight: var(--fw-bold);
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
    // Taux du partenaire : le sien peut différer du taux habituel
    rate = input.required<number>();
}
