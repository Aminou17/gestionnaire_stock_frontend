import { COMPANY_NAME, PRODUCT_NAME, PUBLISHER_NAME } from "../../../core/brand";
import { LegalSection } from "../legal-page/legal-section";

export const PRIVACY_UPDATED = "Dernière mise à jour : 10 décembre 2026";

export const PRIVACY_INTRO = `Quelles données ${PRODUCT_NAME} garde, pourquoi, avec qui elles sont partagées et comment vous gardez la main dessus.`;

// Les points à retenir, affichés en haut de la page
export const PRIVACY_SUMMARY = [
    "Nous ne vendons pas vos données et n'affichons aucune publicité.",
    "Les données de vos clients sont les vôtres : nous les traitons seulement pour vous.",
    "Aucun code Mobile Money ni aucune donnée de carte n'est gardé chez nous.",
    "Vous pouvez consulter, corriger, exporter ou faire effacer vos données.",
];

export const PRIVACY_SECTIONS: LegalSection[] = [
    {
        id: "responsable",
        title: "Qui est responsable",
        body: [
            `${PRODUCT_NAME} est édité par ${PUBLISHER_NAME}, sous la marque ${COMPANY_NAME}, au Burkina Faso. L'éditeur est responsable des données de votre compte, des paiements d'abonnement et des journaux de sécurité.`,
            `${PRODUCT_NAME} s'adresse aux commerçants et à leurs équipes, pas aux enfants.`,
        ],
    },
    {
        id: "donnees",
        title: "Les données traitées",
        body: [
            [
                "Votre compte : nom, prénom, adresse e-mail et mot de passe (gardé sous une forme illisible, jamais en clair). Avec la connexion Google, Google nous transmet votre nom et votre adresse e-mail.",
                "Votre boutique : nom, logo, adresse, téléphone et, si vous les donnez, IFU et RCCM.",
                "Ce que vous saisissez : produits, stock, ventes, caisse, fournisseurs, employés, ainsi que vos clients, leur téléphone et leurs dettes.",
                "La sécurité : connexions, actions importantes et adresse IP.",
                "L'abonnement : dates d'essai, durée choisie, montant et référence de chaque paiement.",
                "Pour les partenaires : nom, adresse e-mail, numéro de retrait Mobile Money, gains et retraits.",
                "Les messages envoyés au support, avec le nom et l'e-mail donnés dans le formulaire.",
                "Des statistiques d'usage : le nom des pages ouvertes et les totaux de la boutique, jamais le détail d'une vente ou d'un client. Elles servent à améliorer le service.",
                "Les visites du site : un identifiant tiré au hasard et gardé dans votre navigateur, les pages ouvertes, le type d'appareil et de navigateur, le site d'où vous venez, et une ville approximative déduite de votre adresse réseau. Aucune autorisation de localisation n'est demandée et l'adresse réseau n'est pas gardée.",
            ],
        ],
    },
    {
        id: "roles",
        title: "Les données de vos clients",
        body: [
            "Le commerçant est responsable des données de ses propres clients qu'il saisit (nom, téléphone, achats, dettes). C'est à lui de les collecter loyalement et d'informer ses clients.",
            `Pour ces données, ${PRODUCT_NAME} agit pour le compte du commerçant : nous les hébergeons et les traitons uniquement pour faire fonctionner le service. Si vous êtes client d'une boutique, adressez-vous d'abord à elle.`,
        ],
    },
    {
        id: "finalites",
        title: "Pourquoi nous les utilisons",
        body: [
            [
                "faire fonctionner le service : compte, ventes, stock, caisse, tickets ;",
                "protéger les comptes : repérer les connexions anormales et freiner les abus ;",
                "gérer l'abonnement, les rappels et les paiements ;",
                "répondre à vos messages ;",
                "améliorer le logiciel et corriger les erreurs ;",
                "respecter nos obligations légales.",
            ],
            "Ces traitements reposent sur l'exécution du service que vous avez demandé, sur notre intérêt à garder le service sûr, ou sur une obligation légale.",
        ],
    },
    {
        id: "prestataires",
        title: "Nos prestataires",
        body: [
            "Nous ne vendons ni ne louons vos données. Seuls quelques prestataires y accèdent, pour leur rôle et rien d'autre :",
            [
                "Cloudflare : diffusion et protection du site caissoro.com ;",
                "Render : serveurs de l'application ;",
                "Neon : base de données ;",
                "Brevo : envoi des e-mails (code de confirmation, mot de passe oublié, rappels, alertes de stock) ;",
                "SaaS Pay : paiements d'abonnement par Mobile Money ;",
                "Google : seulement si vous choisissez de vous connecter avec Google.",
            ],
            "La base de données est aussi copiée chaque jour dans une sauvegarde chiffrée, gardée par l'éditeur. Nous pouvons enfin communiquer des données si une autorité compétente l'exige légalement.",
        ],
    },
    {
        id: "transferts",
        title: "Données hors du Burkina Faso",
        body: [
            "Nos prestataires peuvent héberger les données hors du Burkina Faso. Nous choisissons des prestataires reconnus, qui protègent les données par le chiffrement et des accès limités.",
        ],
    },
    {
        id: "conservation",
        title: "Durée de conservation",
        body: [
            [
                "Les données du compte et de la boutique sont gardées tant que le compte existe, même après la fin de l'abonnement, pour que vous puissiez revenir.",
                "Une boutique supprimée reste récupérable 90 jours, puis elle est effacée définitivement. Des copies peuvent rester un temps dans les sauvegardes chiffrées.",
                "Les codes de confirmation expirent après 15 minutes, les liens de mot de passe oublié après 30 minutes, et une session sans activité après 30 jours.",
                "Les visites du site sont effacées 13 mois après la dernière venue.",
                "Les paiements peuvent être gardés plus longtemps lorsque la loi l'impose.",
            ],
        ],
    },
    {
        id: "securite",
        title: "Sécurité",
        body: [
            [
                "Connexion chiffrée (HTTPS) entre votre appareil et nos serveurs.",
                "Mots de passe hachés : personne ne peut les lire, pas même nous.",
                "Compte bloqué 15 minutes après 5 mots de passe faux.",
                "Chaque boutique est isolée : elle ne voit jamais les données d'une autre.",
                "Chaque employé ne voit que ce que l'administrateur lui autorise.",
            ],
            "Aucun système n'est infaillible. Si un incident touchait vos données, nous vous préviendrions dans les meilleurs délais.",
        ],
    },
    {
        id: "droits",
        title: "Vos droits",
        body: [
            "Vous pouvez à tout moment :",
            [
                "accéder à vos données et les corriger, directement dans l'application ;",
                "les récupérer : l'administrateur de la boutique exporte produits et ventes depuis les paramètres ;",
                "demander leur effacement, ou vous opposer à un traitement.",
            ],
            "Pour toute demande, écrivez-nous par notre formulaire de contact. Nous pouvons vous demander de confirmer votre identité.",
            "Nous nous efforçons de respecter la loi burkinabè n° 001-2021/AN du 30 mars 2021 sur la protection des données personnelles. Si vous estimez que vos droits ne sont pas respectés, vous pouvez saisir la Commission de l'informatique et des libertés (CIL).",
        ],
    },
    {
        id: "appareil",
        title: "Sur votre appareil",
        body: [
            [
                "Un jeton de session garde votre connexion ouverte jusqu'à votre déconnexion ou 30 jours sans activité.",
                "Vos préférences (thème clair ou sombre, affichage des listes) restent sur l'appareil.",
                "Pour travailler sans internet, le catalogue, l'état de la caisse, les pages déjà consultées et les ventes pas encore envoyées sont gardés sur l'appareil. Ils s'effacent avec les données du navigateur ou de l'application.",
            ],
            "La caméra sert seulement à lire les codes-barres, quand vous la lancez : aucune image n'est gardée ni envoyée.",
            "Nous n'utilisons aucun cookie publicitaire. La mesure des visites est faite par nous seuls : votre parcours n'est jamais partagé avec un service de publicité.",
        ],
    },
    {
        id: "modifications",
        title: "Modifications",
        body: [
            "Cette politique peut évoluer avec le service. La date en haut de la page indique la dernière version, et un changement important vous est annoncé dans l'application ou par e-mail.",
        ],
    },
];
