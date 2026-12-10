import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, computed, inject, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { AuthService } from "../../../../core/auth/auth.service";
import { Icon } from "../../../../shared/icon/icon";
import type { IconName } from "../../../../shared/icon/icons";
import { ShopDatePipe } from "../../../../shared/pipes/shop-date.pipe";
import { ToastService } from "../../../../shared/toast/toast.service";
import { ACCOUNT_FAILURES_ALERT, FAILED_LOGINS_ALERT } from "../security-alert";
import { eventIcon, eventLabel, eventTone } from "../security-events";
import { SecurityEvent } from "../security.model";
import { SecurityService } from "../security.service";

type CheckTone = "success" | "warning" | "danger";

// Un point de contrôle, comme le bilan de sécurité de Google : un état et une action
interface Check {
    id: "two-factor" | "sessions" | "failures" | "locked";
    icon: IconName;
    tone: CheckTone;
    title: string;
    text: string;
    link?: { label: string; path: string; query?: Record<string, string> };
    // Barres des 7 derniers jours (connexions échouées)
    bars?: { day: string; height: number; count: number }[];
}

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

@Component({
    selector: "app-security-overview",
    imports: [ShopDatePipe, RouterLink, Icon],
    templateUrl: "./security-overview.html",
    styleUrls: [
        "../../../../shared/dialog/dialog.css",
        "../security-shared.css",
        "./security-overview.css",
    ],
})
export class SecurityOverview {
    private security = inject(SecurityService);
    private auth = inject(AuthService);
    private toast = inject(ToastService);
    private sessionsDialog = viewChild.required<ElementRef<HTMLDialogElement>>("sessionsDialog");

    overview = rxResource({ stream: () => this.security.getOverview() });
    recent = rxResource({ stream: () => this.security.getRecent() });

    password = signal("");
    ending = signal(false);
    endError = signal<string | null>(null);

    checks = computed<Check[]>(() => {
        if (!this.overview.hasValue()) return [];
        const data = this.overview.value();
        const account = data.account;
        const others = Math.max(0, account.sessions - 1);
        const max = Math.max(1, ...data.daily.map((d) => d.failed_logins));

        // Rouge seulement quand quelqu'un insiste : quelques échecs sont des fautes de frappe
        const attack =
            data.failedLogins24h >= FAILED_LOGINS_ALERT ||
            data.topAccountFailures24h > ACCOUNT_FAILURES_ALERT;

        return [
            {
                id: "two-factor",
                icon: "key",
                tone: account.twoFactorEnabled ? "success" : "warning",
                title: "Double authentification",
                text: account.twoFactorEnabled
                    ? "Un code du téléphone est demandé à chaque connexion"
                    : "Désactivée : un mot de passe volé suffit pour entrer",
                link: account.twoFactorEnabled
                    ? undefined
                    : { label: "Activer", path: "/owner/settings/account" },
            },
            {
                id: "sessions",
                icon: "smartphone",
                tone: "success",
                title: "Vos appareils",
                text:
                    others > 0
                        ? `Cet appareil et ${plural(others, "autre", "autres")} sont connectés`
                        : "Seul cet appareil est connecté",
            },
            {
                id: "failures",
                icon: "lock",
                tone: attack ? "danger" : "success",
                title: "Connexions échouées",
                text: this.failuresText(data.failedLogins24h, data.topAccountFailures24h, attack),
                link:
                    data.failedLogins7d > 0
                        ? {
                              label: "Voir",
                              path: "/owner/security/journal",
                              query: { type: "echecs" },
                          }
                        : undefined,
                bars: data.daily.map((d) => ({
                    day: d.day,
                    count: d.failed_logins,
                    // Une barre vide garde une petite hauteur pour rester visible
                    height: Math.max(8, (d.failed_logins / max) * 100),
                })),
            },
            {
                id: "locked",
                icon: "ban",
                tone: data.lockedAccounts > 0 ? "warning" : "success",
                title: "Comptes bloqués",
                text:
                    data.lockedAccounts > 0
                        ? `${plural(data.lockedAccounts, "compte bloqué", "comptes bloqués")} après trop d'essais`
                        : "Aucun compte bloqué en ce moment",
                link:
                    data.lockedAccounts > 0
                        ? {
                              label: "Débloquer",
                              path: "/owner/security/journal",
                              query: { type: "bloques" },
                          }
                        : undefined,
            },
        ];
    });

    // L'état général prend la couleur du point le plus grave
    summary = computed(() => {
        const checks = this.checks();
        const good = checks.filter((c) => c.tone === "success").length;
        const toFix = checks.length - good;
        const tone: CheckTone = checks.some((c) => c.tone === "danger")
            ? "danger"
            : toFix > 0
              ? "warning"
              : "success";

        const title =
            tone === "danger"
                ? "Activité suspecte"
                : tone === "warning"
                  ? plural(toFix, "point à vérifier", "points à vérifier")
                  : "Tout est en ordre";

        return { tone, title, good, total: checks.length, percent: (good / checks.length) * 100 };
    });

    otherSessions = computed(() =>
        this.overview.hasValue() ? Math.max(0, this.overview.value().account.sessions - 1) : 0,
    );

    recentRows = computed(() =>
        this.recent.hasValue()
            ? this.recent.value().data.map((event) => ({
                  event,
                  label: eventLabel(event.action),
                  tone: eventTone(event),
                  icon: eventIcon(event.action),
                  who: this.who(event),
              }))
            : [],
    );

    skeletons = [1, 2, 3, 4];

    openSessions() {
        this.password.set("");
        this.endError.set(null);
        this.sessionsDialog().nativeElement.showModal();
    }

    closeSessions() {
        this.sessionsDialog().nativeElement.close();
    }

    endOtherSessions(event: Event) {
        event.preventDefault();
        if (!this.password()) {
            this.endError.set("Saisissez votre mot de passe.");
            return;
        }

        this.ending.set(true);
        this.endError.set(null);

        this.security.endOtherSessions(this.password(), this.auth.refreshToken).subscribe({
            next: ({ ended }) => {
                this.ending.set(false);
                this.closeSessions();
                this.toast.show(
                    ended > 0
                        ? plural(ended, "appareil déconnecté", "appareils déconnectés")
                        : "Aucun autre appareil n'était connecté",
                );
                this.overview.reload();
                this.recent.reload();
            },
            error: (err: HttpErrorResponse) => {
                this.ending.set(false);
                this.endError.set(err.error?.message ?? "Impossible de déconnecter les appareils.");
            },
        });
    }

    private failuresText(count: number, perAccount: number, attack: boolean) {
        if (count === 0) return "Aucune ces dernières 24 heures";

        const base = `${count} en 24 heures`;
        if (!attack) return `${base}, rien d'anormal`;
        return perAccount > ACCOUNT_FAILURES_ALERT
            ? `${base}, dont ${perAccount} sur un même compte`
            : `${base} : quelqu'un insiste`;
    }

    // Qui a agi, et sur quelle boutique
    private who(event: SecurityEvent) {
        const shop = event.shop_name ?? event.details?.["name"];
        return [event.email ?? event.user_name, typeof shop === "string" ? shop : null]
            .filter(Boolean)
            .join(" · ");
    }
}
