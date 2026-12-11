import { HttpClient } from "@angular/common/http";
import { Injectable, computed, effect, inject } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { tap } from "rxjs";

import { API_URL } from "../api.config";
import { AuthService } from "../auth/auth.service";
import { ModuleStore } from "../modules/module-access";
import { Pricing } from "../pricing/pricing";
import { DEFAULT_COUNTRY_CODE } from "../../shared/phone";
import { setShopTimeZone } from "../../shared/shop-time";
import { ShopSettings, ShopSettingsInput } from "./shop-settings.model";

@Injectable({ providedIn: "root" })
export class ShopSettingsService {
    private http = inject(HttpClient);
    private auth = inject(AuthService);

    // Boutique de la personne connectée, pour le menu et le titre de l'onglet ;
    // rechargée à chaque connexion, le propriétaire n'en a pas
    private current = rxResource({
        params: () => {
            const user = this.auth.user();
            return user && user.role !== "owner" ? user.id : undefined;
        },
        stream: () => this.getSettings(),
    });

    shopName = computed(() => (this.current.hasValue() ? this.current.value().name : ""));
    // Fin de l'essai gratuit, pour la page Abonnement
    trialEndsAt = computed(() =>
        this.current.hasValue() ? (this.current.value().trial_ends_at ?? null) : null,
    );
    private modules = inject(ModuleStore);

    constructor() {
        // Les accès de la boutique sont publiés pour les menus et les gardes, sans qu'ils dépendent de ce service
        effect(() => {
            if (this.current.hasValue()) {
                const settings = this.current.value();
                this.modules.disabled.set(settings.disabled_modules ?? []);
                this.modules.planModules.set(settings.plan_modules ?? []);
                this.modules.subscriptions.set(settings.subscriptions_enabled ?? false);
                this.modules.ready.set(true);
                setShopTimeZone(settings.time_zone ?? null);
            } else if (this.current.error() !== undefined) {
                this.modules.ready.set(true);
            } else if (this.current.status() === "idle") {
                this.modules.disabled.set([]);
                this.modules.planModules.set([]);
                this.modules.subscriptions.set(false);
                this.modules.ready.set(false);
                setShopTimeZone(null);
            }
        });
    }

    subscriptionsEnabled = computed(() =>
        this.current.hasValue() ? (this.current.value().subscriptions_enabled ?? false) : false,
    );
    disabledModules = computed(() =>
        this.current.hasValue() ? (this.current.value().disabled_modules ?? []) : [],
    );
    // Fiche complète de la boutique (nom, logo, bas du ticket), pour dessiner un ticket
    info = computed(() => (this.current.hasValue() ? this.current.value() : null));
    shopLogo = computed(() => (this.current.hasValue() ? this.current.value().logo : null));

    // Indicatif des numéros saisis sans "+" : une seule source pour WhatsApp, l'appel et l'affichage
    defaultCountryCode = computed(() =>
        this.current.hasValue()
            ? (this.current.value().default_country_code ?? DEFAULT_COUNTRY_CODE)
            : DEFAULT_COUNTRY_CODE,
    );

    getSettings() {
        return this.http.get<ShopSettings>(`${API_URL}/shop-settings`);
    }

    // Après un changement de formule confirmé : les accès de la boutique ont pu changer.
    refresh() {
        this.current.reload();
    }

    // Prix de la formule et façon de payer, pour la page Abonnement
    getPricing() {
        return this.http.get<Pricing>(`${API_URL}/shop-settings/pricing`);
    }

    updateSettings(input: ShopSettingsInput) {
        return this.http
            .put<ShopSettings>(`${API_URL}/shop-settings`, input)
            .pipe(tap((settings) => this.current.set(settings)));
    }

    updateLogo(logo: string) {
        return this.http
            .put<ShopSettings>(`${API_URL}/shop-settings/logo`, { logo })
            .pipe(tap((settings) => this.current.set(settings)));
    }

    removeLogo() {
        return this.http
            .delete<ShopSettings>(`${API_URL}/shop-settings/logo`)
            .pipe(tap((settings) => this.current.set(settings)));
    }
}
