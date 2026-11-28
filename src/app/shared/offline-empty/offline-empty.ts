import { Component, computed, inject, input, resource } from "@angular/core";
import { RouterLink } from "@angular/router";

import { AuthService } from "../../core/auth/auth.service";
import { OfflineCopiesService } from "../../core/offline/offline-copies";
import { EmptyState } from "../empty-state/empty-state";

// Page jamais ouverte avec internet : rien à relire. On propose les pages déjà gardées sur l'appareil.
@Component({
    selector: "app-offline-empty",
    imports: [EmptyState, RouterLink],
    template: `
        <app-empty-state
            icon="wifi-off"
            title="Pas encore disponible hors ligne"
            text="Ouvrez cette page une fois avec internet pour la consulter hors ligne."
        >
            <ng-content />
            @if (others().length > 0) {
                <nav class="others" aria-label="Pages disponibles hors ligne">
                    <span class="muted">Déjà disponibles :</span>
                    @for (page of others(); track page.path) {
                        <a class="chip" [routerLink]="page.path">{{ page.label }}</a>
                    }
                </nav>
            }
        </app-empty-state>
    `,
    styles: `
        .others {
            display: flex;
            margin-top: 8px;
            flex-wrap: wrap;
            justify-content: center;
            align-items: center;
            gap: 8px;
            font-size: var(--fs-small);
        }

        .others span {
            flex-basis: 100%;
        }

        .chip {
            text-decoration: none;
        }
    `,
})
export class OfflineEmpty {
    private auth = inject(AuthService);
    private copies = inject(OfflineCopiesService);

    // Page affichée : elle n'est pas proposée à elle-même
    current = input<string>();

    private pages = resource({
        loader: () => {
            const user = this.auth.user();
            return user ? this.copies.availablePages(user.id) : Promise.resolve([]);
        },
    });

    protected others = computed(() =>
        (this.pages.hasValue() ? this.pages.value() : []).filter(
            (page) => page.path !== this.current(),
        ),
    );
}
