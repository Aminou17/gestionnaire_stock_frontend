import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, signal } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";

import { Icon } from "../../../shared/icon/icon";
import { ReferrerAuthService } from "../referrer-auth.service";
import { serverMessage } from "../server-message";

type State = "loading" | "done" | "expired" | "error";

// Lien reçu après l'inscription : l'adresse est vérifiée dès l'ouverture de la page.
// Aucune session n'est ouverte ici : le partenaire se connecte ensuite avec son mot de passe.
@Component({
    selector: "app-referrer-verify-email",
    imports: [RouterLink, Icon],
    templateUrl: "./referrer-verify-email.html",
    styleUrls: ["../../auth/auth-form.css"],
})
export class ReferrerVerifyEmail {
    private auth = inject(ReferrerAuthService);
    private token = inject(ActivatedRoute).snapshot.queryParamMap.get("token") ?? "";

    state = signal<State>("loading");
    email = signal("");
    error = signal<string | null>(null);

    constructor() {
        this.verify();
    }

    verify() {
        if (!/^[a-f0-9]{64}$/.test(this.token)) {
            this.state.set("expired");
            return;
        }

        this.state.set("loading");

        this.auth.verifyEmail(this.token).subscribe({
            next: (res) => {
                this.email.set(res.email);
                this.state.set("done");
            },
            error: (err: HttpErrorResponse) => {
                if (err.status === 400) {
                    this.state.set("expired");
                } else {
                    this.error.set(serverMessage(err));
                    this.state.set("error");
                }
            },
        });
    }
}
