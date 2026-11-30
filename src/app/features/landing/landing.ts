import {
    afterNextRender,
    Component,
    DestroyRef,
    ElementRef,
    computed,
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
import { FcfaPipe } from "../../shared/pipes/fcfa.pipe";
import type { IconName } from "../../shared/icon/icons";

interface Fact {
    icon: IconName;
    title: string;
    text: string;
}

// Produit de l'exemple de bénéfice, avec ses prix dans la boutique de démonstration
interface ProfitExample {
    name: string;
    image: string;
    purchasePrice: number;
    salePrice: number;
}

// Une page montrée sur ordinateur et sur téléphone
interface Tab {
    label: string;
    icon: IconName;
    pc: string;
    tel: string;
    text: string;
    pcAlt: string;
    telAlt: string;
}

interface AccessRow {
    label: string;
    employee: boolean;
}

interface Step {
    title: string;
    text: string;
}

interface Question {
    question: string;
    answer: string;
}

const MAX_QUANTITY = 99;

// Page d'accueil publique : choisir entre se connecter et créer sa boutique
@Component({
    selector: "app-landing",
    imports: [RouterLink, Icon, FcfaPipe, DemoOverlay],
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

    // Page montrée dans l'aperçu ; elle change seule tant que le visiteur n'a pas choisi
    tabIndex = signal(0);
    private picked = false;

    // La mention "gratuit" ou le prix de départ suivent l'interrupteur des abonnements
    protected offer = toSignal(inject(AuthService).getOffer(), {
        initialValue: { free: false, priceFrom: null },
    });
    protected free = computed(() => this.offer().free);
    protected priceFrom = computed(() => (this.offer().free ? null : this.offer().priceFrom));

    facts: Fact[] = [
        { icon: "monitor", title: "Ordinateur et téléphone", text: "Le même compte sur les deux" },
        { icon: "wifi-off", title: "Même sans internet", text: "Vous continuez à vendre" },
        { icon: "message", title: "Reçu par WhatsApp", text: "Envoyé au client après la vente" },
        { icon: "banknote", title: "Espèces et Mobile Money", text: "Suivis séparément" },
    ];

    examples: ProfitExample[] = [
        {
            name: "Huile Dinor 5 L",
            image: "/demo/huile-dinor-5l.jpg",
            purchasePrice: 7200,
            salePrice: 8000,
        },
        {
            name: "Riz Royal Umbrella 25 kg",
            image: "/demo/riz-royal-umbrella.jpg",
            purchasePrice: 15000,
            salePrice: 16500,
        },
        {
            name: "Lait Nido 400 g",
            image: "/demo/lait-nido.jpg",
            purchasePrice: 2700,
            salePrice: 3200,
        },
    ];

    protected example = signal(this.examples[0]);
    protected quantity = signal(10);
    protected unitProfit = computed(() => this.example().salePrice - this.example().purchasePrice);
    protected totalProfit = computed(() => this.unitProfit() * this.quantity());
    protected maxQuantity = MAX_QUANTITY;

    tabs: Tab[] = [
        {
            label: "Vendre",
            icon: "cart",
            pc: "/landing/pc-vente.webp",
            tel: "/landing/tel-vente-3.webp",
            text: "Touchez ou scannez les produits, puis encaissez. Le total se calcule tout seul.",
            pcAlt: "Nouvelle vente sur ordinateur : catalogue en images, panier, total et bouton Encaisser",
            telAlt: "Panier de vente sur téléphone : produits, total, espèces ou Mobile Money, bouton Encaisser",
        },
        {
            label: "Stock",
            icon: "package",
            pc: "/landing/pc-alertes.webp",
            tel: "/landing/tel-alertes.webp",
            text: "Voyez ce qui va manquer et combien commander à chaque fournisseur.",
            pcAlt: "Alertes de stock sur ordinateur : produits presque épuisés, regroupés par fournisseur",
            telAlt: "Alertes de stock sur téléphone : produits presque épuisés, regroupés par fournisseur",
        },
        {
            label: "Caisse",
            icon: "banknote",
            pc: "/landing/pc-caisse.webp",
            tel: "/landing/tel-caisse.webp",
            text: "Suivez l'argent qui entre et qui sort. Le soir, comptez et voyez s'il y a un écart.",
            pcAlt: "Caisse du jour sur ordinateur : solde du tiroir, ajouts, dépenses, retraits et mouvements",
            telAlt: "Caisse du jour sur téléphone : solde du tiroir, ajout, dépense, retrait et mouvements",
        },
        {
            label: "Crédits",
            icon: "users",
            pc: "/landing/pc-clients.webp",
            tel: "/landing/tel-clients.webp",
            text: "Sachez qui vous doit de l'argent, combien et depuis quand.",
            pcAlt: "Crédits clients sur ordinateur : ce que chaque client doit, depuis quand, et le rappel WhatsApp",
            telAlt: "Crédits clients sur téléphone : ce que chaque client doit, depuis quand, et le rappel WhatsApp",
        },
        {
            label: "Bilan",
            icon: "trending-up",
            pc: "/landing/pc-bilan.webp",
            tel: "/landing/tel-bilan.webp",
            text: "Votre bénéfice du jour, du mois ou des dates de votre choix, dépenses retirées.",
            pcAlt: "Bilan sur ordinateur : bénéfice net, ventes de la période, dépenses et valeur du stock",
            telAlt: "Bilan sur téléphone : bénéfice net, ventes de la période, dépenses et valeur du stock",
        },
    ];

    // Ce que voit l'employé ; l'administrateur voit tout
    access: AccessRow[] = [
        { label: "Vendre et encaisser", employee: true },
        { label: "Voir ses ventes", employee: true },
        { label: "Voir toutes les ventes", employee: false },
        { label: "Voir les bénéfices", employee: false },
        { label: "Voir les prix d'achat", employee: false },
        { label: "Changer les réglages", employee: false },
    ];

    steps: Step[] = [
        {
            title: "Créez votre boutique",
            text: "Votre nom, votre numéro, votre adresse e-mail et un mot de passe suffisent.",
        },
        {
            title: "Ajoutez vos produits",
            text: "Indiquez le prix d'achat, le prix de vente et la quantité en stock.",
        },
        {
            title: "Faites votre première vente",
            text: "Le stock, la caisse et le bénéfice se mettent à jour à chaque vente.",
        },
    ];

    questions: Question[] = [
        {
            question: "Faut-il un ordinateur ?",
            answer: "Non. Boutiki marche sur téléphone, tablette et ordinateur. Vous pouvez en utiliser un seul ou passer de l'un à l'autre avec le même compte.",
        },
        {
            question: "Que se passe-t-il si internet coupe ?",
            answer: "Si vous avez déjà ouvert Boutiki avec internet sur cet appareil, vous pouvez continuer à vendre. Les ventes y sont gardées, puis envoyées au retour du réseau. Certaines autres actions demandent internet.",
        },
        {
            question: "Comment le bénéfice est-il calculé ?",
            answer: "Pour chaque vente, Boutiki retire le prix d'achat du prix vraiment payé, remise comprise. Le Bilan retire aussi vos dépenses.",
        },
        {
            question: "Puis-je gérer plusieurs boutiques ?",
            answer: "Oui, avec le même compte. Chaque boutique garde ses produits, ses ventes et sa caisse.",
        },
    ];

    constructor() {
        afterNextRender(() => {
            if (this.animated) {
                this.watchSections();
                this.rotateTabs();
                this.watchMotion();
            }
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

    // Le téléphone glisse légèrement avec la souris (--mx, --my) et le défilement (--p),
    // sans rotation : les captures restent nettes
    private watchMotion() {
        const stages = Array.from(
            this.host.nativeElement.querySelectorAll<HTMLElement>(".devices"),
        );
        const cleanups: Array<() => void> = [];

        for (const stage of stages) {
            const move = (event: PointerEvent) => {
                // Au doigt, c'est le défilement qui anime
                if (event.pointerType !== "mouse") return;

                const box = stage.getBoundingClientRect();
                const x = ((event.clientX - box.left) / box.width) * 2 - 1;
                const y = ((event.clientY - box.top) / box.height) * 2 - 1;
                stage.style.setProperty("--mx", x.toFixed(3));
                stage.style.setProperty("--my", y.toFixed(3));
            };
            const leave = () => {
                stage.style.setProperty("--mx", "0");
                stage.style.setProperty("--my", "0");
            };

            stage.addEventListener("pointermove", move);
            stage.addEventListener("pointerleave", leave);
            cleanups.push(() => {
                stage.removeEventListener("pointermove", move);
                stage.removeEventListener("pointerleave", leave);
            });
        }

        let waiting = false;
        const update = () => {
            waiting = false;
            for (const stage of stages) {
                const box = stage.getBoundingClientRect();
                const middle = box.top + box.height / 2;
                const progress = (middle - window.innerHeight / 2) / window.innerHeight;
                stage.style.setProperty("--p", Math.max(-1, Math.min(1, progress)).toFixed(3));
            }
        };
        const onScroll = () => {
            if (waiting) return;
            waiting = true;
            requestAnimationFrame(update);
        };

        window.addEventListener("scroll", onScroll, { passive: true });
        update();

        this.destroyRef.onDestroy(() => {
            window.removeEventListener("scroll", onScroll);
            for (const cleanup of cleanups) cleanup();
        });
    }

    selectTab(index: number) {
        this.stopRotation();
        this.tabIndex.set(index);
    }

    // Le visiteur regarde ou utilise l'aperçu : il ne doit plus changer sous ses yeux
    stopRotation() {
        this.picked = true;
    }

    changeQuantity(step: number) {
        this.quantity.update((value) => Math.min(MAX_QUANTITY, Math.max(1, value + step)));
    }

    // L'aperçu passe à la page suivante toutes les 5 secondes, seulement s'il est à l'écran
    private rotateTabs() {
        const stage = this.host.nativeElement.querySelector("#apercu .devices");
        if (!stage) return;

        let visible = false;
        const observer = new IntersectionObserver((entries) => {
            visible = entries.some((entry) => entry.isIntersecting);
        });
        observer.observe(stage);

        const timer = setInterval(() => {
            if (!visible || this.picked) return;
            this.tabIndex.update((index) => (index + 1) % this.tabs.length);
        }, 5000);

        this.destroyRef.onDestroy(() => {
            clearInterval(timer);
            observer.disconnect();
        });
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
