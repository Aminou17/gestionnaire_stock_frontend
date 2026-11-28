import { DestroyRef, Directive, ElementRef, computed, effect, inject } from "@angular/core";

import { NetworkService } from "../../core/offline/network.service";
import { ToastService } from "../toast/toast.service";

export const NEEDS_NETWORK = "Disponible avec internet";

// Bouton qui modifie des données : sans internet il reste visible mais grisé,
// et un appui explique pourquoi au lieu de ne rien faire (la vente hors ligne n'en a pas besoin)
@Directive({
    selector: "[appNeedsNetwork]",
    host: {
        "[class.needs-network]": "offline()",
        "[attr.aria-disabled]": "offline() ? 'true' : null",
    },
})
export class NeedsNetwork {
    private network = inject(NetworkService);
    private toast = inject(ToastService);

    protected offline = computed(() => !this.network.online());

    constructor() {
        const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
        const ownTitle = element.getAttribute("title");

        // L'infobulle d'origine revient avec le réseau
        effect(() => {
            if (this.offline()) element.setAttribute("title", NEEDS_NETWORK);
            else if (ownTitle) element.setAttribute("title", ownTitle);
            else element.removeAttribute("title");
        });

        // Écouté avant les clics du bouton lui-même : l'action n'est jamais lancée hors ligne
        const block = (event: Event) => {
            if (!this.offline()) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            this.toast.show(NEEDS_NETWORK, 2500, null, "wifi-off");
        };
        element.addEventListener("click", block, true);
        inject(DestroyRef).onDestroy(() => element.removeEventListener("click", block, true));
    }
}
