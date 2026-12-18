import {
    afterNextRender,
    Component,
    DestroyRef,
    ElementRef,
    inject,
    signal,
    viewChild,
} from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { ActivatedRoute, RouterLink } from "@angular/router";

import { PRODUCT_NAME, TRIAL_DAYS } from "../../core/brand";
import { AuthService } from "../../core/auth/auth.service";
import { DemoService } from "../../core/demo/demo.service";
import { DemoOverlay } from "../../shared/demo-overlay/demo-overlay";
import { Icon } from "../../shared/icon/icon";
import { ScreenShow } from "./screen-show/screen-show";
import { API_URL } from "../../core/api.config";
import { WhatsappIcon } from "../../shared/icon/whatsapp-icon";
import { WhatsappContactLink } from "../../shared/whatsapp-contact-link/whatsapp-contact-link";
import type { IconName } from "../../shared/icon/icons";

interface Atout {
    icon: IconName;
    title: string;
    text: string;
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
    answerLink?: string;
    answerAfterLink?: string;
}

// Page d'accueil publique : choisir entre se connecter et créer son commerce
@Component({
    selector: "app-landing",
    imports: [RouterLink, Icon, WhatsappIcon, DemoOverlay, ScreenShow, WhatsappContactLink],
    templateUrl: "./landing.html",
    styleUrl: "./landing.css",
    host: {
        "[class.animated]": "animated",
        "(document:click)": "closeMenuOnOutside($event)",
        "(document:keydown.escape)": "closeMenuAndFocus()",
    },
})
export class Landing {
    private http = inject(HttpClient);
    protected auth = inject(AuthService);
    private host = inject<ElementRef<HTMLElement>>(ElementRef);
    private destroyRef = inject(DestroyRef);

    private heroCta = viewChild<ElementRef<HTMLElement>>("heroCta");
    private finalCta = viewChild<ElementRef<HTMLElement>>("finalCta");
    private menuArea = viewChild<ElementRef<HTMLElement>>("menuArea");
    private menuButton = viewChild<ElementRef<HTMLButtonElement>>("menuButton");

    productName = PRODUCT_NAME;
    year = new Date().getFullYear();

    // "Essayer sans compte" : le commerce d'exemple se crée derrière l'écran d'attente
    private demo = inject(DemoService);
    protected website = signal("");
    // Retour après les 24 heures de la démonstration
    protected demoEnded = signal(
        inject(ActivatedRoute).snapshot.queryParamMap.get("demo") === "terminee",
    );

    // Le bouton fixe n'apparaît que lorsque les deux boutons de la page sont hors de l'écran
    showSticky = signal(false);
    menuOpen = signal(false);
    previewVisible = signal(
        inject(ActivatedRoute).snapshot.queryParamMap.get("preview") === "true",
    );
    protected whatsappUrl = signal(
        "https://wa.me/?text=Bonjour%2C%20je%20souhaite%20en%20savoir%20plus%20sur%20Caissoro",
    );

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
            title: "Fonctionne hors ligne",
            text: "Sauf pour les modifications",
        },
        { icon: "message", title: "Ticket par WhatsApp", text: "Envoyé au client après la vente" },
        { icon: "shield", title: "Données sauvegardées", text: "Une copie chaque jour" },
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
            label: "Clients et crédits",
            icon: "users",
            screen: "credits",
            text: "Suivez les crédits, les paiements et l'historique de chaque client.",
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
            text: "Commandes fournisseur, inventaires, employés et historique des actions.",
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
            question: "Quelle est la durée de l'essai gratuit ?",
            answer: `L'essai gratuit dure ${TRIAL_DAYS} jours. Consultez la page`,
            answerLink: "/tarifs",
            answerAfterLink: "pour découvrir les formules et leurs prix.",
        },
        {
            question: "Caissoro fonctionne-t-il hors ligne ?",
            answer: "Oui. Caissoro fonctionne hors ligne, sauf pour les modifications. Les ventes réalisées hors ligne se synchronisent au retour de la connexion.",
        },
        {
            question: "Mes données sont-elles en sécurité ?",
            answer: "Oui. Les échanges sont chiffrés, les mots de passe sont stockés sous forme protégée et les données de chaque commerce sont isolées des autres. Une sauvegarde est réalisée chaque jour.",
        },
        {
            question: "Mes employés ont-ils accès à mes bénéfices ?",
            answer: "Non. Les bénéfices, les prix d'achat et le bilan du commerce sont réservés à l'administrateur.",
        },
    ];

    constructor() {
        this.http.get<{ whatsapp: string | null }>(`${API_URL}/auth/public-whatsapp`).subscribe({
            next: ({ whatsapp }) => {
                if (whatsapp) {
                    this.whatsappUrl.set(
                        `https://wa.me/${whatsapp}?text=Bonjour%2C%20je%20souhaite%20en%20savoir%20plus%20sur%20Caissoro`,
                    );
                }
            },
        });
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
            const buttons = [this.heroCta(), this.finalCta()].filter(
                (button): button is ElementRef<HTMLElement> => Boolean(button),
            );
            const away = buttons.length > 0 && buttons.every((button) => hidden.get(button.nativeElement));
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

    openPreview() {
        this.previewVisible.set(true);
        this.closeMenu();
        window.scrollTo({ top: 0, behavior: "auto" });
    }

    hidePreview() {
        this.previewVisible.set(false);
        this.closeMenu();
        window.scrollTo({ top: 0, behavior: "auto" });
    }

    toggleMenu() {
        this.menuOpen.update((open) => !open);
    }

    closeMenu() {
        this.menuOpen.set(false);
    }

    closeMenuAndFocus() {
        if (!this.menuOpen()) return;
        this.closeMenu();
        this.menuButton()?.nativeElement.focus();
    }

    closeMenuOnOutside(event: Event) {
        const target = event.target;
        if (target instanceof Node && this.menuArea()?.nativeElement.contains(target)) return;
        this.closeMenu();
    }
}

// Sans observateur, ou si l'utilisateur limite les animations, tout reste visible tout de suite
function canAnimate(): boolean {
    if (typeof IntersectionObserver === "undefined") return false;

    return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}
