import { Injectable, signal } from "@angular/core";

import type { IconName } from "../icon/icons";

// Bouton facultatif dans le message ("Garder", "Annuler")
export interface ToastAction {
    label: string;
    run: () => void;
}

// Petit message de confirmation en bas de l'écran ("Produit enregistré").
// Il disparaît seul après quelques secondes ; un nouveau message remplace l'ancien.
@Injectable({ providedIn: "root" })
export class ToastService {
    readonly message = signal<string | null>(null);
    readonly action = signal<ToastAction | null>(null);
    // Coche pour une confirmation, autre icône pour une simple information
    readonly icon = signal<IconName>("check");
    private timer: ReturnType<typeof setTimeout> | undefined;

    show(
        message: string,
        duration = 3000,
        action: ToastAction | null = null,
        icon: IconName = "check",
    ) {
        clearTimeout(this.timer);
        this.message.set(message);
        this.action.set(action);
        this.icon.set(icon);
        this.timer = setTimeout(() => this.hide(), duration);
    }

    hide() {
        clearTimeout(this.timer);
        this.message.set(null);
        this.action.set(null);
    }

    // Le bouton du message fait son action puis le ferme
    runAction() {
        const action = this.action();
        this.hide();
        action?.run();
    }
}
