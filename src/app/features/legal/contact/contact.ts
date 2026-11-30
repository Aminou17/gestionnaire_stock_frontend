import { Component, computed, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { AuthService } from "../../../core/auth/auth.service";
import { PRODUCT_NAME } from "../../../core/brand";
import { SupportService } from "../../../core/support/support.service";
import { Icon } from "../../../shared/icon/icon";
import { LegalPage } from "../legal-page/legal-page";

interface Question {
    question: string;
    answer: string;
}

const QUESTIONS: Question[] = [
    {
        question: "Comment créer ma boutique ?",
        answer: `Sur l'écran de connexion, choisissez « Créer ma boutique », indiquez le nom de votre boutique et vos coordonnées, puis choisissez un mot de passe. Votre espace est prêt en quelques minutes.`,
    },
    {
        question: "J'ai oublié mon mot de passe",
        answer: `Sur l'écran de connexion, touchez « Mot de passe oublié », saisissez votre adresse e-mail : vous recevez un lien pour en choisir un nouveau. Pensez à regarder dans vos courriers indésirables.`,
    },
    {
        question: "Mes données sont-elles en sécurité ?",
        answer: `Oui. La connexion est chiffrée, les mots de passe sont protégés, les données de chaque boutique sont séparées de celles des autres. Vos données sont sauvegardées chaque jour. Tous les détails sont dans la politique de confidentialité.`,
    },
    {
        question: "Comment ajouter mes employés ?",
        answer: `Dans le menu, ouvrez « Employés » puis « Nouvel employé ». Donnez son nom et son e-mail et choisissez son rôle : il reçoit ses accès et ne voit que ce que son rôle autorise. Cette page est réservée à l'administrateur.`,
    },
];

// Affichée seulement quand les abonnements sont désactivés ; activés, aucun mot sur le prix
const FREE_QUESTION: Question = {
    question: `${PRODUCT_NAME} est-il gratuit ?`,
    answer: "Oui, totalement gratuit, sans carte bancaire.",
};

@Component({
    selector: "app-contact",
    imports: [LegalPage, Icon, RouterLink],
    templateUrl: "./contact.html",
    styleUrl: "./contact.css",
})
export class Contact {
    protected auth = inject(AuthService);
    protected support = inject(SupportService);

    protected productName = PRODUCT_NAME;
    private free = toSignal(this.auth.isFree(), { initialValue: false });

    // Seuls l'administrateur et les employés écrivent au support dans l'application
    protected canWriteSupport = computed(() => {
        const user = this.auth.user();
        return this.auth.isLoggedIn() && (user?.role === "admin" || user?.role === "manager");
    });

    protected questions = computed(() => (this.free() ? [...QUESTIONS, FREE_QUESTION] : QUESTIONS));
    constructor() {
        if (this.canWriteSupport()) this.support.refreshUnread("user");
    }

    protected openIndex: number | null = null;

    protected toggle(index: number) {
        this.openIndex = this.openIndex === index ? null : index;
    }
}
