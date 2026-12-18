import { Component, computed, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { HttpClient } from "@angular/common/http";

import { API_URL } from "../../../core/api.config";
import { AuthService } from "../../../core/auth/auth.service";
import { PRODUCT_NAME } from "../../../core/brand";
import { SupportService } from "../../../core/support/support.service";
import { Icon } from "../../../shared/icon/icon";
import { WhatsappIcon } from "../../../shared/icon/whatsapp-icon";
import { LegalPage } from "../legal-page/legal-page";

interface Question {
    question: string;
    answer: string;
}

const QUESTIONS: Question[] = [
    {
        question: "Comment s'inscrire ?",
        answer: `Sur l'écran de connexion, sélectionnez « S'inscrire », renseignez vos coordonnées et choisissez un mot de passe. Votre espace Caissoro est ensuite créé.`,
    },
    {
        question: "J'ai oublié mon mot de passe",
        answer: `Sur l'écran de connexion, touchez « Mot de passe oublié », saisissez votre adresse e-mail : vous recevez un lien pour en choisir un nouveau.`,
    },
    {
        question: "Mes données sont-elles en sécurité ?",
        answer: `Oui. La connexion est chiffrée, les mots de passe sont protégés, les données de chaque commerce sont séparées de celles des autres. Vos données sont sauvegardées chaque jour. Tous les détails sont dans la politique de confidentialité.`,
    },
    {
        question: "Comment ajouter mes employés ?",
        answer: `Dans le menu, ouvrez « Employés » puis « Nouvel employé ». Donnez son nom et son e-mail et choisissez son rôle : il reçoit ses accès et ne voit que ce que son rôle autorise. Cette page est réservée à l'administrateur.`,
    },
];

@Component({
    selector: "app-contact",
    imports: [LegalPage, Icon, RouterLink, WhatsappIcon],
    templateUrl: "./contact.html",
    styleUrl: "./contact.css",
})
export class Contact {
    protected auth = inject(AuthService);
    protected support = inject(SupportService);
    private http = inject(HttpClient);

    protected whatsappUrl = signal(
        "https://wa.me/?text=Bonjour%2C%20je%20souhaite%20contacter%20le%20support%20Caissoro",
    );

    protected productName = PRODUCT_NAME;

    // Seuls l'administrateur et les employés écrivent au support dans l'application
    protected canWriteSupport = computed(() => {
        const user = this.auth.user();
        return this.auth.isLoggedIn() && (user?.role === "admin" || user?.role === "manager");
    });

    protected questions = QUESTIONS;
    constructor() {
        if (this.canWriteSupport()) this.support.refreshUnread("user");
        this.http.get<{ whatsapp: string | null }>(`${API_URL}/auth/public-whatsapp`).subscribe({
            next: ({ whatsapp }) => {
                if (whatsapp) {
                    this.whatsappUrl.set(
                        `https://wa.me/${whatsapp}?text=Bonjour%2C%20je%20souhaite%20contacter%20le%20support%20Caissoro`,
                    );
                }
            },
        });
    }

    protected openIndex: number | null = null;

    protected toggle(index: number) {
        this.openIndex = this.openIndex === index ? null : index;
    }
}
