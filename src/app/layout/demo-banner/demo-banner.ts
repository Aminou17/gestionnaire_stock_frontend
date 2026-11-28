import { Component, DestroyRef, computed, inject, signal } from "@angular/core";

import { AuthService } from "../../core/auth/auth.service";
import { DemoService } from "../../core/demo/demo.service";
import { Icon } from "../../shared/icon/icon";
import { KeepShopDialog } from "./keep-shop-dialog/keep-shop-dialog";

const HOUR = 3_600_000;

// Bandeau de la boutique de démonstration : toujours visible, avec le temps qui reste avant l'effacement
@Component({
    selector: "app-demo-banner",
    imports: [Icon, KeepShopDialog],
    templateUrl: "./demo-banner.html",
    styleUrl: "./demo-banner.css",
})
export class DemoBanner {
    protected auth = inject(AuthService);
    protected demo = inject(DemoService);

    // Recalculé chaque minute pour que "23 h" devienne "22 h" sans recharger
    private now = signal(Date.now());

    protected left = computed(() => {
        const endsAt = this.auth.access()?.demoEndsAt;
        if (!endsAt) return null;

        const ms = new Date(endsAt).getTime() - this.now();
        if (ms <= 0) return "bientôt";
        if (ms < HOUR) return `dans ${Math.max(1, Math.ceil(ms / 60_000))} min`;
        return `dans ${Math.floor(ms / HOUR)} h`;
    });

    // Moins d'une heure : le bandeau passe à l'orange
    protected urgent = computed(() => {
        const endsAt = this.auth.access()?.demoEndsAt;
        return !!endsAt && new Date(endsAt).getTime() - this.now() < HOUR;
    });

    constructor() {
        const timer = setInterval(() => this.now.set(Date.now()), 60_000);
        inject(DestroyRef).onDestroy(() => clearInterval(timer));
    }
}
