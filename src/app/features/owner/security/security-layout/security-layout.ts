import { Component } from "@angular/core";
import { RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";

import { PageHeader } from "../../../../layout/page-header/page-header";

// Coquille de la section Sécurité : titre, onglets, puis la page choisie
@Component({
    selector: "app-security-layout",
    imports: [PageHeader, RouterOutlet, RouterLink, RouterLinkActive],
    templateUrl: "./security-layout.html",
    styleUrl: "./security-layout.css",
})
export class SecurityLayout {
    // Deux onglets : l'aperçu pour savoir si tout va bien, le journal pour chercher
    tabs = [
        { path: "/owner/security", label: "Aperçu", exact: true },
        { path: "/owner/security/journal", label: "Journal", exact: false },
    ];
}
