import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, signal } from "@angular/core";
import { Router } from "@angular/router";

import { Icon } from "../../../shared/icon/icon";
import { ReferrerAuthService } from "../referrer-auth.service";
import { RulesList } from "../rules-list/rules-list";
import { serverMessage } from "../server-message";

// Première connexion, ou règles changées depuis : à accepter avant d'entrer
@Component({
    selector: "app-referrer-rules",
    imports: [Icon, RulesList],
    templateUrl: "./referrer-rules.html",
    styleUrls: ["../../auth/auth-form.css", "./referrer-rules.css"],
})
export class ReferrerRules {
    protected auth = inject(ReferrerAuthService);
    private router = inject(Router);

    loading = signal(false);
    accepted = signal(false);
    error = signal<string | null>(null);

    constructor() {
        const profile = this.auth.profile();
        if (profile) {
            if (profile.rulesAccepted) this.router.navigate(["/referrer"]);
            return;
        }

        this.auth.loadProfile().subscribe({
            next: (p) => {
                if (p.rulesAccepted) this.router.navigate(["/referrer"]);
            },
            error: (err: HttpErrorResponse) => this.error.set(serverMessage(err)),
        });
    }

    accept() {
        if (!this.accepted()) {
            this.error.set("Cochez la case pour accepter les règles.");
            return;
        }

        this.loading.set(true);
        this.error.set(null);

        this.auth.acceptRules().subscribe({
            next: () => this.router.navigate(["/referrer"]),
            error: (err: HttpErrorResponse) => {
                this.loading.set(false);
                this.error.set(serverMessage(err));
            },
        });
    }
}
