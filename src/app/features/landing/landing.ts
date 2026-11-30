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

interface Picture {
    src: string;
    alt: string;
}

// Un point fort, expliqué uniquement avec de vraies captures
interface Highlight {
    id: string;
    title: string;
    text: string;
    points: string[];
    pc: Picture;
    // La première est posée sur l'ordinateur ; sur petit écran, les deux sont côte à côte
    phones: Picture[];
    zoom: Picture & { height: number };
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

interface Step {
    title: string;
    text: string;
}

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

    highlights: Highlight[] = [
        {
            id: "credits",
            title: "Sachez qui vous doit de l'argent",
            text: "Chaque crédit est lié à un client. Vous voyez le montant, depuis quand, et tous ses achats.",
            points: [
                "Le total des crédits à récupérer",
                "Les paiements, même en plusieurs fois",
                "Un bouton pour relancer le client",
            ],
            pc: {
                src: "/landing/pc-clients.webp",
                alt: "Crédits clients sur ordinateur : le total à récupérer et ce que chaque client doit",
            },
            phones: [
                {
                    src: "/landing/tel-client.webp",
                    alt: "Fiche d'une cliente sur téléphone : son crédit, les boutons et ses achats",
                },
                {
                    src: "/landing/tel-clients.webp",
                    alt: "Crédits clients sur téléphone : le total à récupérer et chaque client",
                },
            ],
            zoom: {
                src: "/landing/zoom-credit.webp",
                alt: "Crédit de 18 200 F avec les boutons Encaisser et Relancer sur WhatsApp",
                height: 567,
            },
        },
        {
            id: "benefice",
            title: "Voyez ce que vous gagnez",
            text: "Chaque produit affiche son prix d'achat, son prix de vente et sa marge. Le Bilan donne votre bénéfice.",
            points: [
                "La marge de chaque produit",
                "Le bénéfice du jour, du mois ou de vos dates",
                "Les dépenses déjà retirées",
            ],
            pc: {
                src: "/landing/pc-bilan.webp",
                alt: "Bilan sur ordinateur : bénéfice net, ventes de la période, crédit et dépenses",
            },
            phones: [
                {
                    src: "/landing/tel-produit.webp",
                    alt: "Fiche d'un produit sur téléphone : prix de vente, prix d'achat, marge et stock",
                },
                {
                    src: "/landing/tel-bilan.webp",
                    alt: "Bilan sur téléphone : bénéfice net, ventes de la période et valeur du stock",
                },
            ],
            zoom: {
                src: "/landing/zoom-marge.webp",
                alt: "Prix de vente 8 000 F, prix d'achat 7 200 F, marge 800 F et 22 en stock",
                height: 420,
            },
        },
    ];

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
            label: "Ticket",
            icon: "receipt",
            pc: "/landing/pc-ticket.webp",
            tel: "/landing/tel-ticket.webp",
            text: "Après la vente, ouvrez le ticket ou envoyez-le au client par WhatsApp.",
            pcAlt: "Vente payée sur ordinateur : le montant et les boutons Ticket et Ticket WhatsApp",
            telAlt: "Vente payée sur téléphone : le montant et les boutons Ticket et Ticket WhatsApp",
        },
        {
            label: "Produits",
            icon: "package",
            pc: "/landing/pc-produits.webp",
            tel: "/landing/tel-produits.webp",
            text: "Retrouvez chaque produit avec sa photo, son prix et son stock.",
            pcAlt: "Liste des produits sur ordinateur avec photo, catégorie, prix, marge et stock",
            telAlt: "Liste des produits sur téléphone avec photo, catégorie, prix et stock",
        },
        {
            label: "Alertes",
            icon: "alert",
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
