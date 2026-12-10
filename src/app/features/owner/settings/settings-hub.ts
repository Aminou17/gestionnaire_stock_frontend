import { Component, computed, inject } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { AuthService } from "../../../core/auth/auth.service";
import { ThemeService } from "../../../core/theme/theme.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { Avatar } from "../../../shared/avatar/avatar";
import { Icon } from "../../../shared/icon/icon";
import { MailSettingsService } from "../mail-settings.service";
import { OwnerShopService } from "../owner-shop.service";
import { ReferralAdminService } from "../referral/referral-admin.service";

// Pastille d'état au bout d'une ligne : l'essentiel se lit sans ouvrir l'écran
export interface RowState {
    label: string;
    tone: "success" | "warning" | "neutral";
}

// Page d'entrée des réglages, comme Stripe ou Shopify : des groupes de lignes, chacune ouvre son écran
@Component({
    selector: "app-owner-settings",
    imports: [RouterLink, PageHeader, Avatar, Icon],
    templateUrl: "./settings-hub.html",
    styleUrls: ["../owner-switch.css", "./settings-rows.css", "./settings-hub.css"],
})
export class OwnerSettings {
    protected auth = inject(AuthService);
    protected theme = inject(ThemeService);
    private owner = inject(OwnerShopService);
    private mail = inject(MailSettingsService);
    private referral = inject(ReferralAdminService);

    private subscriptions = rxResource({ stream: () => this.owner.getSubscriptions() });
    private mailSettings = rxResource({ stream: () => this.mail.get() });
    private signup = rxResource({ stream: () => this.referral.getSignupSettings() });

    protected account = computed<RowState>(() =>
        this.auth.user()?.twoFactorEnabled
            ? { label: "Protégé", tone: "success" }
            : { label: "À protéger", tone: "warning" },
    );

    protected payments = computed<RowState | null>(() => {
        if (!this.subscriptions.hasValue()) return null;

        return this.subscriptions.value().enabled
            ? { label: "Ouverts", tone: "success" }
            : { label: "Coupés", tone: "neutral" };
    });

    protected mailState = computed<RowState | null>(() => {
        if (!this.mailSettings.hasValue()) return null;

        const settings = this.mailSettings.value();
        if (settings.activeSource === "none") return { label: "Non réglé", tone: "warning" };

        return { label: settings.activeSource === "brevo" ? "Brevo" : "Gmail", tone: "success" };
    });

    protected signupState = computed<RowState | null>(() => {
        if (!this.signup.hasValue()) return null;

        return this.signup.value().open
            ? { label: "Ouverte", tone: "success" }
            : { label: "Sur invitation", tone: "neutral" };
    });
}
