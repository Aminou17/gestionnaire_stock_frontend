import { HttpErrorResponse } from "@angular/common/http";
import { Component, DestroyRef, OnInit, inject, input, signal } from "@angular/core";

import { ReferrerAuthService } from "../referrer-auth.service";
import { serverMessage } from "../server-message";

// Attente entre deux envois, comme l'API (un lien par minute au plus)
const WAIT_SECONDS = 60;

// « Rien reçu ? Renvoyer l'e-mail » : après l'inscription et à la connexion d'une adresse pas vérifiée
@Component({
    selector: "app-resend-verification",
    template: `
        <p class="resend" aria-live="polite">
            @if (wait() > 0) {
                <span class="muted">
                    @if (sent()) {
                        E-mail renvoyé.
                    }
                    Nouvel envoi possible dans {{ wait() }} s
                </span>
            } @else {
                Rien reçu ?
                <button type="button" class="link" [disabled]="loading()" (click)="resend()">
                    Renvoyer l'e-mail
                </button>
            }
            @if (error()) {
                <span class="error" role="alert">{{ error() }}</span>
            }
        </p>
    `,
    styles: `
        .resend {
            margin: 0;
            min-height: 44px;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: center;
            gap: 4px;
            color: var(--text-muted);
            font-size: 14px;
            text-align: center;
        }

        .link {
            min-height: 44px;
            padding: 0 4px;
            border: 0;
            background: none;
            color: var(--primary-text);
            font: inherit;
            font-weight: var(--fw-semibold);
            cursor: pointer;
        }

        .link:hover {
            text-decoration: underline;
        }

        .link:focus-visible {
            outline: 2px solid var(--primary);
            outline-offset: 2px;
            border-radius: 4px;
        }

        .error {
            flex-basis: 100%;
            color: var(--danger);
        }
    `,
})
export class ResendVerification implements OnInit {
    private auth = inject(ReferrerAuthService);

    email = input.required<string>();
    // Juste après l'inscription, un lien vient de partir : on attend avant de proposer le renvoi
    startWaiting = input(false);

    protected wait = signal(0);
    protected sent = signal(false);
    protected loading = signal(false);
    protected error = signal<string | null>(null);

    private timer = setInterval(() => this.wait.update((s) => Math.max(0, s - 1)), 1000);

    constructor() {
        inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
    }

    ngOnInit() {
        if (this.startWaiting()) this.wait.set(WAIT_SECONDS);
    }

    resend() {
        this.loading.set(true);
        this.error.set(null);

        this.auth.resendVerification(this.email()).subscribe({
            next: () => {
                this.loading.set(false);
                this.sent.set(true);
                this.wait.set(WAIT_SECONDS);
            },
            error: (err: HttpErrorResponse) => {
                this.loading.set(false);
                this.error.set(serverMessage(err));
            },
        });
    }
}
