import { HttpClient } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";

import { API_URL } from "../../core/api.config";

export interface MailSettings {
    gmailUser: string | null;
    hasPassword: boolean;
    unreadable: boolean;
    updatedAt: string | null;
    // D'où vient le compte qui envoie en ce moment : Brevo passe avant Gmail quand le serveur le règle
    activeSource: "brevo" | "database" | "env" | "none";
    // Adresse qui apparaît comme expéditeur
    sender: string | null;
}

@Injectable({ providedIn: "root" })
export class MailSettingsService {
    private http = inject(HttpClient);

    get() {
        return this.http.get<MailSettings>(`${API_URL}/mail-settings`);
    }

    // Changer ou retirer le compte qui envoie redemande le mot de passe du propriétaire
    save(gmailUser: string, gmailPassword: string, confirmPassword: string) {
        return this.http.put<MailSettings>(`${API_URL}/mail-settings`, {
            gmailUser,
            ...(gmailPassword ? { gmailPassword } : {}),
            confirmPassword,
        });
    }

    remove(confirmPassword: string) {
        return this.http.delete<MailSettings>(`${API_URL}/mail-settings`, {
            body: { confirmPassword },
        });
    }

    sendTest() {
        return this.http.post<{ message: string }>(`${API_URL}/mail-settings/test`, {});
    }
}
