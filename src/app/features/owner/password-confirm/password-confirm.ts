import { Component, ElementRef, model, signal, viewChild } from "@angular/core";

import { Icon } from "../../../shared/icon/icon";

// Champ « Votre mot de passe » des fenêtres qui touchent à l'argent : prix, paiements, remboursements.
// L'API le vérifie avant d'agir ; il n'est jamais gardé.
@Component({
    selector: "app-password-confirm",
    imports: [Icon],
    template: `
        <label class="field">
            <span class="label"><app-icon name="lock" [size]="14" /> Votre mot de passe</span>
            <span class="box">
                <input
                    #input
                    class="input"
                    name="confirmPassword"
                    autocomplete="current-password"
                    maxlength="200"
                    required
                    [type]="shown() ? 'text' : 'password'"
                    [value]="value()"
                    (input)="value.set($any($event.target).value)"
                />
                <button
                    type="button"
                    class="eye"
                    [attr.aria-label]="
                        shown() ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                    "
                    (click)="shown.set(!shown())"
                >
                    <app-icon [name]="shown() ? 'eye-off' : 'eye'" [size]="18" />
                </button>
            </span>
            <small class="muted">Cette action est notée dans le journal de sécurité.</small>
        </label>
    `,
    styles: `
        .field {
            display: grid;
            gap: 6px;
        }

        .label {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: var(--fs-small);
            font-weight: var(--fw-semibold);
        }

        .box {
            position: relative;
            display: block;
        }

        .input {
            padding-right: 44px;
        }

        .eye {
            position: absolute;
            top: 50%;
            right: 4px;
            display: grid;
            place-items: center;
            width: 36px;
            height: 36px;
            border: 0;
            border-radius: 50%;
            background: none;
            color: var(--text-muted);
            transform: translateY(-50%);
            cursor: pointer;
        }

        .eye:hover {
            background: var(--neutral-soft);
            color: var(--text);
        }

        small {
            font-size: var(--fs-caption);
        }
    `,
})
export class PasswordConfirm {
    value = model("");
    protected shown = signal(false);

    private input = viewChild.required<ElementRef<HTMLInputElement>>("input");

    // Vide le champ à chaque ouverture de fenêtre
    reset() {
        this.value.set("");
        this.shown.set(false);
    }

    focus() {
        this.input().nativeElement.focus();
    }
}
