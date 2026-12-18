import { HttpClient } from "@angular/common/http";
import { Component, computed, HostListener, inject, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { API_URL } from "../../core/api.config";
import { AuthService } from "../../core/auth/auth.service";
import { PRODUCT_NAME, TRIAL_DAYS } from "../../core/brand";
import type { DurationKey, PlanKey, PublicPricingOffer } from "../../core/pricing/pricing";
import { Icon } from "../../shared/icon/icon";
import { FcfaPipe } from "../../shared/pipes/fcfa.pipe";
import { WhatsappIcon } from "../../shared/icon/whatsapp-icon";
import { WhatsappContactLink } from "../../shared/whatsapp-contact-link/whatsapp-contact-link";
import { DemoService } from "../../core/demo/demo.service";
import { DemoOverlay } from "../../shared/demo-overlay/demo-overlay";
import { PlanPicker } from "../subscription/plan-picker/plan-picker";

@Component({
    selector: "app-public-pricing",
    imports: [RouterLink, Icon, FcfaPipe, WhatsappIcon, DemoOverlay, PlanPicker, WhatsappContactLink],
    templateUrl: "./public-pricing.html",
    styleUrl: "./public-pricing.css",
})
export class PublicPricing {
    private http = inject(HttpClient);
    private demo = inject(DemoService);
    protected auth = inject(AuthService);

    protected productName = PRODUCT_NAME;
    protected trialDays = TRIAL_DAYS;
    protected plan = signal<PlanKey>("SOLO");
    protected duration = signal<DurationKey>("month");
    protected menuOpen = signal(false);
    protected showSticky = signal(false);
    protected whatsappUrl = signal(
        "https://wa.me/?text=Bonjour%2C%20je%20souhaite%20en%20savoir%20plus%20sur%20Caissoro",
    );
    protected offer = rxResource({
        stream: () => this.http.get<PublicPricingOffer>(`${API_URL}/auth/public-pricing`),
    });

    protected selectedPrice = computed(() => {
        if (!this.offer.hasValue()) return null;
        const prices = this.offer.value().prices;
        return this.plan() === "SOLO" ? prices.solo[this.duration()] : prices.boutique[this.duration()];
    });

    protected toggleMenu() {
        this.menuOpen.update((open) => !open);
        if (this.menuOpen()) this.showSticky.set(false);
        else this.updateSticky();
    }

    protected closeMenu() {
        this.menuOpen.set(false);
        this.updateSticky();
    }

    protected tryDemo() {
        this.closeMenu();
        this.demo.start();
    }

    @HostListener("document:click", ["$event"])
    protected closeMenuOnOutside(event: Event) {
        const target = event.target;
        if (!(target instanceof Element) || target.closest(".menu-area")) return;
        this.closeMenu();
    }

    @HostListener("document:keydown.escape")
    protected closeMenuOnEscape() {
        if (!this.menuOpen()) return;
        this.closeMenu();
    }

    @HostListener("window:scroll")
    @HostListener("window:resize")
    protected updateSticky() {
        if (typeof window === "undefined" || this.menuOpen()) return;
        const action = document.querySelector<HTMLElement>(".chosen-price .start-button");
        if (!action) {
            this.showSticky.set(false);
            return;
        }
        const bounds = action.getBoundingClientRect();
        this.showSticky.set(bounds.bottom <= 0);
    }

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
    }
}
