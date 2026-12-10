import { signal } from "@angular/core";
import { Observable, Subscription } from "rxjs";

// L'API renvoie les listes par pages de 30 : une page pleine veut dire qu'il en reste peut-être
export const PAGE_SIZE = 30;

// Une liste de la boîte de messages, chargée page par page avec "Voir plus"
export class InboxList<T> {
    items = signal<T[]>([]);
    loading = signal(false);
    error = signal(false);
    hasMore = signal(false);

    private page = 1;
    private request: Subscription | null = null;

    constructor(private fetch: (page: number) => Observable<T[]>) {}

    // Recharge depuis la première page (changement de filtre, élément traité)
    load() {
        this.page = 1;
        this.run(false);
    }

    more() {
        if (this.loading() || !this.hasMore()) return;

        this.page++;
        this.run(true);
    }

    private run(append: boolean) {
        // Une réponse lente d'un ancien filtre ne doit pas remplacer la nouvelle
        this.request?.unsubscribe();
        this.loading.set(true);
        this.error.set(false);

        this.request = this.fetch(this.page).subscribe({
            next: (rows) => {
                this.items.update((items) => (append ? [...items, ...rows] : rows));
                this.hasMore.set(rows.length === PAGE_SIZE);
                this.loading.set(false);
            },
            error: () => {
                this.error.set(true);
                this.loading.set(false);
            },
        });
    }
}
