import { HttpClient } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";

import { OwnerPricing, PlanKey, Pricing } from "../../core/pricing/pricing";
import { API_URL } from "../../core/api.config";
import {
    CreatedShop,
    MarginReport,
    NewShopInput,
    OwnedShop,
    OwnedShopDetail,
    PlatformOverview,
    ShopHealth,
    ShopModules,
    ShopStatus,
    ShopUsage,
    SubscriptionsState,
    TemporaryPassword,
    UsageReport,
    ValueReport,
} from "./owned-shop.model";
import { Period } from "./period";
import { VisitorDetail, VisitorList, VisitorStage } from "./visitors-panel/visitor.model";

// Paramètres d'adresse d'une période : deux dates, ou un nombre de jours
const periodQuery = (period: Period | number): Record<string, string | number> =>
    typeof period === "number" ? { days: period } : { from: period.from, to: period.to };

@Injectable({ providedIn: "root" })
export class OwnerShopService {
    private http = inject(HttpClient);

    getShops() {
        return this.http.get<OwnedShop[]>(`${API_URL}/shops`);
    }

    getSubscriptions() {
        return this.http.get<SubscriptionsState>(`${API_URL}/platform/subscriptions`);
    }

    getWhatsapp() {
        return this.http.get<{ whatsapp: string | null }>(`${API_URL}/platform/whatsapp`);
    }

    setWhatsapp(whatsapp: string) {
        return this.http.put<{ whatsapp: string | null }>(`${API_URL}/platform/whatsapp`, { whatsapp });
    }

    // Active ou désactive la page Abonnement pour tous les commerces (mot de passe redemandé)
    setSubscriptions(enabled: boolean, confirmPassword: string) {
        return this.http.put<SubscriptionsState>(`${API_URL}/platform/subscriptions`, {
            enabled,
            confirmPassword,
        });
    }

    // Prix de la formule et instructions de paiement à la main
    getPricing() {
        return this.http.get<OwnerPricing>(`${API_URL}/platform/pricing`);
    }

    // Changer un prix redemande le mot de passe
    setPricing(pricing: Pricing, confirmPassword: string) {
        return this.http.put<OwnerPricing>(`${API_URL}/platform/pricing`, {
            ...pricing,
            confirmPassword,
        });
    }

    // Les accès d'un commerce, chacun avec son état
    getShopModules(id: number) {
        return this.http.get<ShopModules>(`${API_URL}/shops/${id}/modules`);
    }

    // disabled : les accès retirés ; une liste vide rend tout
    setShopModules(id: number, disabled: string[]) {
        return this.http.put<ShopModules>(`${API_URL}/shops/${id}/modules`, { disabled });
    }

    // Marge de chaque commerce : sur deux dates, ou sur les N derniers jours
    getMargins(period: Period | number = 30) {
        const params = periodQuery(period);
        return this.http.get<MarginReport>(`${API_URL}/shops/stats/margins`, { params });
    }

    // Pages ouvertes chaque jour dans chaque commerce
    getUsage(period: Period) {
        return this.http.get<UsageReport>(`${API_URL}/shops/stats/usage`, {
            params: { ...period },
        });
    }

    // Taille, apport et coût de chaque commerce : sur deux dates, ou sur les N derniers jours
    getValues(period: Period | number) {
        const params = periodQuery(period);
        return this.http.get<ValueReport>(`${API_URL}/shops/stats/value`, { params });
    }

    // Ce que l'hébergement coûte par mois, en francs
    setHostingCost(amount: number) {
        return this.http.put<{ hosting_cost: number }>(`${API_URL}/shops/stats/hosting-cost`, {
            amount,
        });
    }

    // Activité d'un commerce : pages ouvertes par jour et pages les plus utilisées
    getShopUsage(id: number, period: Period) {
        return this.http.get<ShopUsage>(`${API_URL}/shops/${id}/usage`, { params: { ...period } });
    }

    // Chiffres clés de la page Statistiques : encaissé, inscriptions, essais, un point par jour
    getOverview(period: Period) {
        return this.http.get<PlatformOverview>(`${API_URL}/shops/stats/overview`, {
            params: { ...period },
        });
    }

    // Visiteurs du site public sur la période, filtrés par étape
    getVisitors(period: Period, stage: VisitorStage, page: number, pageSize: number) {
        return this.http.get<VisitorList>(`${API_URL}/shops/stats/visitors`, {
            params: { ...period, stage, page, pageSize },
        });
    }

    // Un visiteur et son parcours sur le site
    getVisitor(id: string) {
        return this.http.get<VisitorDetail>(`${API_URL}/shops/stats/visitors/${id}`);
    }

    // Démonstrations sans compte : ouvertes en ce moment
    getDemoStats() {
        return this.http.get<{ active: number }>(`${API_URL}/shops/stats/demos`);
    }

    // Santé de tous les commerces, les plus en difficulté d'abord
    // Abonnements encaissés ce mois-ci et le mois dernier
    getRevenue() {
        return this.http.get<{ this_month: number; last_month: number }>(
            `${API_URL}/shops/stats/revenue`,
        );
    }

    getHealth() {
        return this.http.get<ShopHealth[]>(`${API_URL}/shops/stats/health`);
    }

    getShopHealth(id: number) {
        return this.http.get<ShopHealth>(`${API_URL}/shops/${id}/health`);
    }

    getShop(id: number) {
        return this.http.get<OwnedShopDetail>(`${API_URL}/shops/${id}`);
    }

    // Lien envoyé par e-mail : le propriétaire ne voit jamais le mot de passe choisi
    sendResetLink(id: number, userId: number) {
        return this.http.post<{ message: string }>(`${API_URL}/shops/${id}/reset-link`, { userId });
    }

    // Affiché une seule fois ; la personne devra le changer à sa prochaine connexion.
    // Les actions ci-dessous redemandent le mot de passe du propriétaire (confirmPassword)
    setTemporaryPassword(id: number, userId: number, confirmPassword: string) {
        return this.http.post<TemporaryPassword>(`${API_URL}/shops/${id}/temporary-password`, {
            userId,
            confirmPassword,
        });
    }

    createShop(input: NewShopInput) {
        return this.http.post<CreatedShop>(`${API_URL}/shops`, input);
    }

    // Dernier jour payé inclus (AAAA-MM-JJ), ou null pour retirer la date
    setPaidUntil(id: number, paidUntil: string | null, confirmPassword: string) {
        return this.http.patch<OwnedShop>(`${API_URL}/shops/${id}/paid-until`, {
            paidUntil,
            confirmPassword,
        });
    }

    // Formule du commerce, sans paiement (un paiement noté change aussi la formule)
    setPlan(id: number, plan: PlanKey, confirmPassword: string) {
        return this.http.put<{ id: number; plan: PlanKey }>(`${API_URL}/shops/${id}/plan`, {
            plan,
            confirmPassword,
        });
    }

    // Jours d'essai à partir d'aujourd'hui, ou null pour retirer l'essai
    setTrial(id: number, trialDays: number | null, confirmPassword: string) {
        return this.http.patch<OwnedShop>(`${API_URL}/shops/${id}/trial`, {
            trialDays,
            confirmPassword,
        });
    }

    setStatus(id: number, status: ShopStatus) {
        return this.http.patch<OwnedShop>(`${API_URL}/shops/${id}/status`, { status });
    }

    // Le commerce est bloquée et gardée 90 jours avant d'être effacée
    deleteShop(id: number) {
        return this.http.delete<OwnedShop>(`${API_URL}/shops/${id}`);
    }

    // Effacement immédiat et sans retour : l'e-mail et le numéro redeviennent libres
    purgeShop(id: number, confirmPassword: string) {
        return this.http.delete<void>(`${API_URL}/shops/${id}/purge`, {
            body: { confirmPassword },
        });
    }

    restoreShop(id: number) {
        return this.http.post<OwnedShop>(`${API_URL}/shops/${id}/restore`, {});
    }
}
