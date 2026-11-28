import { Component, inject } from "@angular/core";

import { DemoService } from "../../core/demo/demo.service";
import { Icon } from "../icon/icon";
import { IconName } from "../icon/icons";

// Ce que la démonstration prépare, coché l'une après l'autre pendant l'attente
const STEPS: { label: string; icon: IconName }[] = [
    { label: "12 produits avec leurs photos", icon: "package" },
    { label: "Clients, dont un avec une dette", icon: "users" },
    { label: "Les ventes des 7 derniers jours", icon: "receipt" },
    { label: "La caisse du jour, ouverte", icon: "wallet" },
];

// Écran d'attente de "Essayer sans compte", et message si la démo ne peut pas démarrer
@Component({
    selector: "app-demo-overlay",
    imports: [Icon],
    templateUrl: "./demo-overlay.html",
    styleUrl: "./demo-overlay.css",
})
export class DemoOverlay {
    protected demo = inject(DemoService);
    protected steps = STEPS;
}
