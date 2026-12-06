import { Component, ElementRef, OnInit, computed, inject, input, output, signal } from "@angular/core";

import { GoogleButtonText, GoogleSignIn } from "../../../core/auth/google-sign-in";

const LABELS: Record<GoogleButtonText, string> = {
    signin_with: "Se connecter avec Google",
    signup_with: "S'inscrire avec Google",
    continue_with: "Continuer avec Google",
};

// Bouton « Continuer avec Google » ; rien ne s'affiche si Google n'est pas configuré
@Component({
    selector: "app-google-button",
    template: `
        <div class="wrap" [hidden]="!shown()">
            <div class="btn-google">
                <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
                    <path
                        fill="#EA4335"
                        d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"
                    />
                    <path
                        fill="#4285F4"
                        d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"
                    />
                    <path
                        fill="#FBBC05"
                        d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"
                    />
                    <path
                        fill="#34A853"
                        d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"
                    />
                </svg>
                <span>{{ label() }}</span>
                <!-- Le vrai bouton de Google, invisible par-dessus : il reçoit le clic mais n'affiche pas le compte -->
                <div class="google"></div>
            </div>
            <p class="or"><span>ou</span></p>
        </div>
    `,
    styles: `
        :host {
            display: block;
        }

        .btn-google {
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 10px;
            min-height: 40px;
            border: 1px solid color-mix(in srgb, var(--text) 15%, var(--surface));
            border-radius: 8px;
            background: var(--surface);
            color: var(--text);
            font-size: 15px;
            font-weight: 500;
            overflow: hidden;
            transition: background-color 0.15s;
        }

        .btn-google:hover {
            background: color-mix(in srgb, var(--text) 4%, var(--surface));
        }

        svg {
            flex: none;
        }

        .google {
            position: absolute;
            inset: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            opacity: 0.01;
            cursor: pointer;
        }

        .or {
            display: flex;
            align-items: center;
            gap: 14px;
            margin: 18px 0 0;
            color: var(--text-muted);
            font-size: 13px;
        }

        .or::before,
        .or::after {
            content: "";
            flex: 1;
            height: 1px;
            background: color-mix(in srgb, var(--text) 10%, var(--surface));
        }
    `,
})
export class GoogleButton implements OnInit {
    private google = inject(GoogleSignIn);
    private host = inject<ElementRef<HTMLElement>>(ElementRef);

    text = input<GoogleButtonText>("continue_with");
    label = computed(() => LABELS[this.text()]);
    credential = output<string>();
    shown = signal(false);

    async ngOnInit() {
        const id = await this.google.load();
        if (!id) return;

        this.google.onCredential((credential) => this.credential.emit(credential));

        const target = this.host.nativeElement.querySelector<HTMLElement>(".google")!;
        // On mesure l'hôte : le bouton invisible doit couvrir tout le bouton affiché
        // Google dessine le bouton en pixels : entre 200 et 400
        const width = Math.min(400, Math.max(200, Math.round(this.host.nativeElement.clientWidth)));

        id.renderButton(target, {
            type: "standard",
            theme: "outline",
            size: "large",
            shape: "rectangular",
            text: this.text(),
            locale: "fr",
            width,
        });
        this.shown.set(true);
    }
}
