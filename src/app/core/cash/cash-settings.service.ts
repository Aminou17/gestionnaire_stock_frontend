import { HttpClient } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";

import { API_URL } from "../api.config";

export interface CashSettings {
    // L'employé clôture sans connaître le solde attendu
    blind_close: boolean;
    // Fond gardé dans le tiroir au comptage du soir ; null : tout reste dans le tiroir
    drawer_float: number | null;
    // Écart jusqu'auquel aucune raison n'est demandée
    gap_tolerance: number;
    updated_at: string | null;
}

export interface CashSettingsUpdate {
    blindClose: boolean;
    drawerFloat: number | null;
    gapTolerance: number;
}

@Injectable({ providedIn: "root" })
export class CashSettingsService {
    private http = inject(HttpClient);

    getSettings() {
        return this.http.get<CashSettings>(`${API_URL}/cash-settings`);
    }

    updateSettings(update: CashSettingsUpdate) {
        return this.http.put<CashSettings>(`${API_URL}/cash-settings`, update);
    }
}
