import { Component, computed, input, signal } from "@angular/core";

// Photo de profil. Sans photo : les initiales si on donne le nom, sinon la silhouette par défaut.
// La taille vient du CSS de l'endroit où on l'utilise.
@Component({
    selector: "app-avatar",
    template: `
        @if (src(); as src) {
            <img [src]="src" alt="" (error)="failedPhoto.set(photo())" />
        } @else {
            <span class="initials">{{ initials() }}</span>
        }
    `,
    styles: `
        :host {
            display: inline-grid;
            place-items: center;
            border-radius: 50%;
            overflow: hidden;
            background: var(--neutral-soft);
            color: var(--text-muted);
            container-type: inline-size;
        }

        img {
            display: block;
            width: 100%;
            height: 100%;
            object-fit: cover;
        }

        .initials {
            font-size: 38cqi;
            font-weight: var(--fw-semibold);
            line-height: 1;
        }
    `,
})
export class Avatar {
    photo = input<string | null | undefined>(null);
    // Nom de la personne : ses initiales remplacent la silhouette quand il n'y a pas de photo
    name = input<string | null | undefined>(null);

    // Photo illisible : on retombe sur les initiales ou la silhouette
    protected failedPhoto = signal<string | null | undefined>(undefined);

    protected src = computed(() => {
        const photo = this.photo();
        if (photo && photo !== this.failedPhoto()) return photo;
        return this.name()?.trim() ? null : "/avatar-default.png";
    });

    protected initials = computed(() =>
        (this.name() ?? "")
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? "")
            .join(""),
    );
}
