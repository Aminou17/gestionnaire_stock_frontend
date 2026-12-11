import {
    afterNextRender,
    Component,
    DestroyRef,
    ElementRef,
    inject,
    signal,
    viewChild,
} from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";

import { COMPANY_NAME, PRODUCT_NAME, TRIAL_DAYS } from "../../core/brand";
import { DemoService } from "../../core/demo/demo.service";
import { DemoOverlay } from "../../shared/demo-overlay/demo-overlay";
import { Icon } from "../../shared/icon/icon";
import { ScreenShow } from "./screen-show/screen-show";
import type { IconName } from "../../shared/icon/icons";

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

interface Question {
    question: string;
    answer: string;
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

    atouts: Atout[] = [
        {
            icon: "monitor",
            title: "Ordinateur et téléphone",
            text: "Le même compte partout",
        },
        {
            icon: "wifi-off",
            title: "Ventes hors ligne",
            text: "Enregistrées même sans internet",
        },
        { icon: "message", title: "Ticket par WhatsApp", text: "Envoyé au client après la vente" },
        { icon: "shield", title: "Données sauvegardées", text: "Une copie chaque jour" },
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
            text: "Vos employés voient leurs propres ventes, jamais vos bénéfices.",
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
            text: "Onze outils en plus : commandes fournisseur, inventaires, employés, historique des actions…",
        },
    ];

    customerItems = [
        "Le montant dû et l'ancienneté du crédit",
        "L'historique des achats",
        "Les paiements, en une ou plusieurs fois",
    ];

    // Réponses vérifiées dans le logiciel : les revoir si ces règles changent
    protected trialDays = TRIAL_DAYS;

    questions: Question[] = [
        {
            question: "Combien de temps puis-je essayer ?",
            answer: `${TRIAL_DAYS} jours, gratuitement et avec toutes les fonctions. Ensuite, l'abonnement se paie à l'avance par Mobile Money, pour 1 mois ou 1 an, en formule Solo (un seul compte) ou Boutique (avec vos employés). Vos données restent gardées.`,
        },
        {
            question: "Puis-je vendre sans connexion internet ?",
            answer: "Oui. Ouvrez la page de vente une fois avec internet : vous pouvez ensuite encaisser sans connexion. Les ventes sont enregistrées sur l'appareil et se synchronisent automatiquement dès que le réseau revient. Certaines actions, comme la modification d'un produit, nécessitent une connexion.",
        },
        {
            question: "Mes données sont-elles en sécurité ?",
            answer: "Oui. Les échanges sont chiffrés, les mots de passe sont stockés sous forme protégée et les données de chaque boutique sont isolées des autres. Une sauvegarde est réalisée chaque jour.",
        },
        {
            question: "Mes employés ont-ils accès à mes bénéfices ?",
            answer: "Non. Les bénéfices, les prix d'achat et le bilan de la boutique sont réservés à l'administrateur.",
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
