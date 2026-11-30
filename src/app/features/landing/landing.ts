import {
    afterNextRender,
    Component,
    DestroyRef,
    ElementRef,
    inject,
    signal,
    viewChild,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, RouterLink } from "@angular/router";

import { AuthService } from "../../core/auth/auth.service";
import { COMPANY_NAME, PRODUCT_NAME } from "../../core/brand";
import { DemoService } from "../../core/demo/demo.service";
import { DemoOverlay } from "../../shared/demo-overlay/demo-overlay";
import { Icon } from "../../shared/icon/icon";
import { ScreenShow } from "./screen-show/screen-show";
import type { IconName } from "../../shared/icon/icons";

interface Reason {
    icon: IconName;
    title: string;
    text: string;
}

interface Atout {
    icon: IconName;
    title: string;
    text: string;
}

interface Slide {
    src: string;
    alt: string;
}

// Une page de l'aperçu ; "screen" est le nom des captures
interface Tab {
    label: string;
    icon: IconName;
    screen: string;
    text: string;
}

// Ce qu'un rôle voit, et ce qui lui reste caché
interface Role {
    title: string;
    icon: IconName;
    allowed: string[];
    denied: string[];
}

interface Question {
    question: string;
    answer: string;
}

interface Step {
    title: string;
    text: string;
}

// Page d'accueil publique : choisir entre se connecter et créer sa boutique
@Component({
    selector: "app-landing",
    imports: [RouterLink, Icon, DemoOverlay, ScreenShow],
    templateUrl: "./landing.html",
    styleUrl: "./landing.css",
    host: { "[class.animated]": "animated" },
})
export class Landing {
    private host = inject<ElementRef<HTMLElement>>(ElementRef);
    private destroyRef = inject(DestroyRef);

    private heroCta = viewChild<ElementRef<HTMLElement>>("heroCta");
    private finalCta = viewChild<ElementRef<HTMLElement>>("finalCta");

    productName = PRODUCT_NAME;
    companyName = COMPANY_NAME;
    year = new Date().getFullYear();

    // "Essayer sans compte" : la boutique d'exemple se crée derrière l'écran d'attente
    private demo = inject(DemoService);
    protected website = signal("");
    // Retour après les 24 heures de la démonstration
    protected demoEnded = signal(
        inject(ActivatedRoute).snapshot.queryParamMap.get("demo") === "terminee",
    );

    // Le bouton fixe n'apparaît que lorsque les deux boutons de la page sont hors de l'écran
    showSticky = signal(false);

    // Les sections ne sont cachées avant leur apparition que si le navigateur sait les révéler
    animated = canAnimate();

    // Page choisie dans l'aperçu
    tabIndex = signal(0);

    // "Totalement gratuit" seulement si les abonnements sont désactivés ; activés, rien ne s'affiche
    protected free = toSignal(inject(AuthService).isFree(), { initialValue: false });

    atouts: Atout[] = [
        {
            icon: "monitor",
            title: "Ordinateur et téléphone",
            text: "Un seul compte pour les deux",
        },
        {
            icon: "wifi-off",
            title: "Ventes hors ligne",
            text: "Envoyées au retour du réseau",
        },
        { icon: "message", title: "Ticket par WhatsApp", text: "Partagé après la vente" },
        { icon: "store", title: "Plusieurs boutiques", text: "Réunies dans un même compte" },
    ];

    reasons: Reason[] = [
        {
            icon: "cart",
            title: "Ventes rapides",
            text: "Scannez ou touchez un produit, puis encaissez en espèces ou par Mobile Money.",
        },
        {
            icon: "box",
            title: "Stock à jour",
            text: "Chaque vente ajuste le stock. Les alertes signalent les produits à commander.",
        },
        {
            icon: "banknote",
            title: "Caisse maîtrisée",
            text: "Suivez les entrées et les sorties d'argent, puis vérifiez l'écart au comptage.",
        },
        {
            icon: "trending-up",
            title: "Bénéfice calculé",
            text: "Consultez la marge de vos produits et votre bénéfice, dépenses déduites.",
        },
    ];

    // En-tête sur ordinateur : les pages défilent dans le navigateur
    heroPc: Slide[] = [
        {
            src: "/landing/pc-accueil.webp",
            alt: "Accueil sur ordinateur : ventes du jour, argent en caisse, bénéfice et graphique de la semaine",
        },
        {
            src: "/landing/pc-vente.webp",
            alt: "Nouvelle vente sur ordinateur : produits en images, panier, total et bouton Encaisser",
        },
        {
            src: "/landing/pc-produits.webp",
            alt: "Liste des produits sur ordinateur avec photo, prix, marge et stock de chaque produit",
        },
        {
            src: "/landing/pc-caisse.webp",
            alt: "Caisse du jour sur ordinateur : solde du tiroir et mouvements de la journée",
        },
    ];

    // En-tête sur téléphone : une vente, du premier produit à l'encaissement
    heroTel: Slide[] = [
        {
            src: "/landing/tel-vente-1.webp",
            alt: "Vente sur téléphone, étape 1 : le catalogue avec la photo et le prix de chaque produit",
        },
        {
            src: "/landing/tel-vente-2.webp",
            alt: "Vente sur téléphone, étape 2 : les produits touchés s'ajoutent, avec le total en bas",
        },
        {
            src: "/landing/tel-vente-3.webp",
            alt: "Vente sur téléphone, étape 3 : le panier, le mode de paiement et le bouton Encaisser",
        },
        {
            src: "/landing/tel-vente-4.webp",
            alt: "Vente sur téléphone, étape 4 : la vente est encaissée, le ticket part par WhatsApp",
        },
    ];

    tabs: Tab[] = [
        {
            label: "Vente",
            icon: "cart",
            screen: "vente",
            text: "Ajoutez les produits au panier, puis encaissez.",
        },
        {
            label: "Accueil",
            icon: "dashboard",
            screen: "accueil",
            text: "Retrouvez les chiffres essentiels de la journée.",
        },
        {
            label: "Produits",
            icon: "package",
            screen: "produits",
            text: "Consultez les prix et le stock de chaque produit.",
        },
        {
            label: "Caisse",
            icon: "banknote",
            screen: "caisse",
            text: "Suivez le solde et chaque mouvement de la journée.",
        },
        {
            label: "Bilan",
            icon: "trending-up",
            screen: "bilan",
            text: "Analysez vos ventes, vos dépenses et votre bénéfice.",
        },
        {
            label: "Alertes",
            icon: "alert",
            screen: "alertes",
            text: "Préparez vos commandes, fournisseur par fournisseur.",
        },
        {
            label: "Employés",
            icon: "user",
            screen: "employe",
            text: "Vos employés voient la caisse et leurs propres ventes.",
        },
        {
            label: "Menu",
            icon: "menu",
            screen: "menu",
            text: "Les pages de tous les jours restent à portée de main.",
        },
        {
            label: "Plus d'outils",
            icon: "more",
            screen: "outils",
            text: "Dix outils en plus : inventaires, fournisseurs, employés, historique des actions…",
        },
    ];

    customerItems = [
        "Le montant dû et l'ancienneté du crédit",
        "L'historique des achats",
        "Les paiements, en une ou plusieurs fois",
    ];

    roles: Role[] = [
        {
            title: "Administrateur",
            icon: "shield",
            allowed: [
                "Le menu complet",
                "Les ventes de toute l'équipe",
                "Les bénéfices et les prix d'achat",
                "Le bilan et les dépenses",
                "Les fournisseurs et les entrées de stock",
                "L'historique des actions",
                "Les réglages de la boutique",
            ],
            denied: [],
        },
        {
            title: "Employés",
            icon: "user",
            allowed: [
                "Leurs propres ventes",
                "Les produits et leur stock",
                "Les clients et leurs crédits",
            ],
            denied: [
                "Les bénéfices",
                "Les prix d'achat",
                "Le bilan et les dépenses",
                "Les réglages de la boutique",
            ],
        },
    ];

    // Réponses vérifiées dans le logiciel : les revoir si ces règles changent
    questions: Question[] = [
        {
            question: "Et sans connexion ?",
            answer: "Vous continuez à vendre. Ouvrez d'abord la page de vente une fois avec internet : ensuite, les ventes faites sans connexion sont gardées sur l'appareil, puis envoyées au retour du réseau. D'autres actions, comme modifier un produit, demandent internet.",
        },
        {
            question: "Mes données sont-elles protégées ?",
            answer: "Oui. La connexion est chiffrée, les mots de passe ne sont jamais conservés en clair et les données de chaque boutique sont séparées. Vos données sont sauvegardées chaque jour.",
        },
        {
            question: "Mes employés voient-ils mes bénéfices ?",
            answer: "Non. Les bénéfices de la boutique, les prix d'achat et le bilan sont réservés à l'administrateur.",
        },
        {
            question: "Puis-je utiliser mon téléphone et mon ordinateur ?",
            answer: "Oui. Connectez-vous avec le même compte sur les deux. Une vente faite sans connexion apparaît sur l'autre appareil après son envoi.",
        },
    ];

    steps: Step[] = [
        {
            title: "Créez votre compte",
            text: "Indiquez votre nom, votre numéro, votre adresse e-mail et un mot de passe.",
        },
        {
            title: "Ajoutez vos produits",
            text: "Renseignez leurs prix et leur stock de départ.",
        },
        {
            title: "Enregistrez une vente",
            text: "Le stock se met à jour automatiquement.",
        },
    ];

    constructor() {
        afterNextRender(() => {
            if (this.animated) this.watchSections();
            this.watchButtons();
        });
    }

    tryDemo() {
        this.demo.start(this.website());
    }

    // Ouvre l'aperçu directement sur « Plus d'outils »
    showTools() {
        this.tabIndex.set(this.tabs.findIndex((tab) => tab.screen === "outils"));
        this.scrollTo("apercu");
    }

    // Chaque bloc marqué "reveal" s'affiche une seule fois, quand il entre dans l'écran
    private watchSections() {
        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (!entry.isIntersecting) continue;
                    entry.target.classList.add("shown");
                    observer.unobserve(entry.target);
                }
            },
            { threshold: 0.15, rootMargin: "0px 0px -40px 0px" },
        );

        this.host.nativeElement.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
        this.destroyRef.onDestroy(() => observer.disconnect());
    }

    private watchButtons() {
        if (typeof IntersectionObserver === "undefined") return;

        const hidden = new Map<Element, boolean>();
        const observer = new IntersectionObserver((entries) => {
            for (const entry of entries) hidden.set(entry.target, !entry.isIntersecting);
            const buttons = [this.heroCta(), this.finalCta()];
            const away = buttons.every((button) => button && hidden.get(button.nativeElement));
            this.showSticky.set(away);
        });

        for (const button of [this.heroCta(), this.finalCta()]) {
            if (button) observer.observe(button.nativeElement);
        }
        this.destroyRef.onDestroy(() => observer.disconnect());
    }

    scrollTo(id: string) {
        const smooth = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        document.getElementById(id)?.scrollIntoView({ behavior: smooth ? "smooth" : "auto" });
    }
}

// Sans observateur, ou si l'utilisateur limite les animations, tout reste visible tout de suite
function canAnimate(): boolean {
    if (typeof IntersectionObserver === "undefined") return false;

    return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}
