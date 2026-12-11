import { COMPANY_NAME, PRODUCT_NAME, PUBLISHER_NAME } from "../../../core/brand";
import { LegalSection } from "../legal-page/legal-section";

export const TERMS_UPDATED = "Dernière mise à jour : 11 décembre 2026";

export const TERMS_INTRO = `Les règles d'utilisation de ${PRODUCT_NAME}, sur le site comme dans l'application Android.`;

// Les points à retenir, affichés en haut de la page
export const TERMS_SUMMARY = [
    "Un essai gratuit pour commencer, puis un abonnement payé à l'avance.",
    "Aucun paiement automatique : vous payez seulement quand vous le décidez.",
    "Vos données restent les vôtres et s'exportent à tout moment.",
    "Vous pouvez arrêter quand vous voulez, sans frais.",
];

export const TERMS_SECTIONS: LegalSection[] = [
    {
        id: "objet",
        title: "Objet et éditeur",
        body: [
            `${PRODUCT_NAME} est un logiciel de gestion de boutique en ligne : ventes, caisse, stock, clients et employés. Il est édité par ${PUBLISHER_NAME}, sous la marque ${COMPANY_NAME}, au Burkina Faso.`,
            `En créant un compte ou en utilisant ${PRODUCT_NAME}, vous acceptez ces conditions. Dans ce texte, « nous » désigne l'éditeur et « vous » le commerçant qui utilise le service.`,
        ],
    },
    {
        id: "compte",
        title: "Votre compte",
        body: [
            [
                "Les informations données à l'inscription doivent être exactes.",
                "Votre mot de passe est personnel : vous êtes responsable de ce qui se fait avec votre compte.",
                "Vous pouvez créer des comptes pour vos employés et choisir ce qu'ils voient. Vous restez responsable de leur usage.",
                "Prévenez-nous vite si vous pensez que quelqu'un utilise votre compte sans votre accord.",
            ],
        ],
    },
    {
        id: "essai-abonnement",
        title: "Essai et abonnement",
        body: [
            "Chaque nouvelle boutique commence par un essai gratuit, avec toutes les fonctions. Sa durée est indiquée dans la page Abonnement.",
            [
                "Ensuite, l'accès se poursuit avec un abonnement payé à l'avance, pour 1 mois ou 1 an, dans l'une des deux formules : Solo, pour un seul compte, ou Boutique, avec les employés et toutes les fonctions.",
                "Changer de formule en cours de période est possible : la nouvelle formule commence tout de suite, et les jours déjà payés sont convertis à sa valeur.",
                "Le prix est affiché dans l'application avant tout paiement. Un changement de prix ne touche pas une période déjà payée.",
                "Il n'y a aucun renouvellement automatique : chaque période se paie par une action de votre part.",
            ],
        ],
    },
    {
        id: "fin-acces",
        title: "Fin de l'essai ou de l'abonnement",
        body: [
            [
                "Un rappel vous est envoyé par e-mail et dans l'application 3 jours avant la fin.",
                "Pendant les 3 jours qui suivent la fin, la boutique reste ouverte en lecture : vous pouvez tout consulter et exporter, mais plus vendre ni modifier.",
                "Ensuite, l'accès à la boutique est fermé. Vous pouvez toujours vous connecter, payer, exporter vos données et nous écrire.",
                "Vos données sont conservées : un paiement rouvre l'accès là où vous l'aviez laissé.",
            ],
        ],
    },
    {
        id: "paiement",
        title: "Paiement et remboursement",
        body: [
            "Le paiement se fait par Mobile Money chez notre prestataire de paiement, SaaS Pay. Nous ne recevons ni ne gardons aucun code secret ni aucune donnée de carte.",
            "Une demande de remboursement (paiement en double, erreur, problème venant de notre service) se fait par notre formulaire de contact. Elle est étudiée au cas par cas.",
        ],
    },
    {
        id: "partenaires",
        title: "Programme partenaire",
        body: [
            `Un partenaire recommande ${PRODUCT_NAME} avec son code. Il reçoit une part des paiements d'abonnement des boutiques inscrites avec ce code, versée par Mobile Money à sa demande.`,
            "Le taux, le retrait minimum et les cas d'annulation sont précisés dans les règles acceptées dans l'espace partenaire. Inscrire sa propre boutique ou de fausses boutiques entraîne la suspension du compte et l'annulation des gains non versés.",
        ],
    },
    {
        id: "donnees",
        title: "Vos données",
        body: [
            `Les données que vous saisissez (produits, ventes, clients, caisse) restent les vôtres. Nous les traitons uniquement pour faire fonctionner ${PRODUCT_NAME}. L'administrateur de la boutique peut les exporter depuis les paramètres, même quand l'accès est fermé. Le détail figure dans la politique de confidentialité.`,
        ],
    },
    {
        id: "hors-ligne",
        title: "Sans internet",
        body: [
            "Sans connexion, vous pouvez continuer à vendre et relire les pages déjà ouvertes. Ces données sont gardées sur l'appareil, puis les ventes sont envoyées automatiquement au retour du réseau.",
            "Tant qu'une vente n'est pas envoyée, elle n'existe que sur cet appareil : si vous effacez les données du navigateur ou perdez l'appareil avant l'envoi, elle est perdue. Les prix et le stock affichés sont ceux du dernier passage en ligne.",
        ],
    },
    {
        id: "usage",
        title: "Ce qui est interdit",
        body: [
            "Il est interdit de :",
            [
                "utiliser le service pour une activité illégale ou frauduleuse ;",
                "tenter d'accéder aux données d'une autre boutique ou de contourner les protections ;",
                "perturber ou surcharger volontairement le service ;",
                "copier, revendre ou redistribuer le logiciel sans autorisation.",
            ],
        ],
    },
    {
        id: "disponibilite",
        title: "Disponibilité et sauvegardes",
        body: [
            "Nous faisons notre possible pour que le service fonctionne en continu, sans pouvoir garantir l'absence de coupure (maintenance, incident, panne d'un prestataire). La base de données est sauvegardée chaque jour. Nous vous conseillons d'exporter aussi vos données de temps en temps.",
        ],
    },
    {
        id: "propriete",
        title: "Propriété intellectuelle",
        body: [
            `${PRODUCT_NAME}, son code, son design et sa marque appartiennent à l'éditeur. Vous recevez un droit d'usage personnel et non transférable le temps de votre essai ou de votre abonnement. Votre nom, votre logo et vos contenus restent à vous.`,
        ],
    },
    {
        id: "responsabilite",
        title: "Responsabilité",
        body: [
            `${PRODUCT_NAME} est un outil d'aide à la gestion : vous restez responsable de vos décisions, de votre comptabilité et de vos obligations légales. Dans les limites permises par la loi, nous ne répondons pas des pertes indirectes (chiffre d'affaires, clientèle) liées à l'utilisation du service.`,
        ],
    },
    {
        id: "fermeture",
        title: "Arrêt et fermeture du compte",
        body: [
            "Vous pouvez arrêter quand vous voulez, sans frais : il suffit de ne pas renouveler. Pour supprimer votre boutique, faites-en la demande par notre formulaire de contact. Elle reste récupérable 90 jours, puis elle est effacée définitivement.",
            "Nous pouvons suspendre ou fermer un compte qui ne respecte pas ces conditions, en vous prévenant lorsque c'est possible.",
        ],
    },
    {
        id: "droit",
        title: "Modifications et droit applicable",
        body: [
            "Nous pouvons faire évoluer ces conditions. La date en haut de la page indique la dernière version, et un changement important vous est annoncé dans l'application ou par e-mail.",
            "Ces conditions sont soumises au droit du Burkina Faso. En cas de désaccord, nous cherchons d'abord une solution à l'amiable.",
        ],
    },
];
