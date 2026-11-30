import { Component, ElementRef, computed, input, output, signal, viewChild } from "@angular/core";

import { COUNTRY_LIST, FREQUENT_CODES, countryName, flagUrl } from "../country-codes";
import { Icon } from "../icon/icon";

// "Côte d'Ivoire" se trouve aussi en tapant "cote"
const plain = (text: string) =>
    text
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLowerCase();

let nextId = 0;

// Bouton drapeau + indicatif, qui ouvre la liste des pays avec une recherche
@Component({
    selector: "app-country-picker",
    imports: [Icon],
    templateUrl: "./country-picker.html",
    styleUrl: "./country-picker.css",
})
export class CountryPicker {
    readonly code = input.required<string>();
    readonly disabled = input(false);
    readonly invalid = input(false);
    readonly picked = output<string>();
    readonly closed = output<void>();

    private box = viewChild.required<ElementRef<HTMLDialogElement>>("box");
    private searchBox = viewChild<ElementRef<HTMLInputElement>>("searchBox");

    protected titleId = `country-picker-${nextId++}`;
    protected open = signal(false);
    protected search = signal("");

    protected flag = computed(() => flagUrl(this.code()));
    protected buttonLabel = computed(() => {
        const name = countryName(this.code());
        return `Indicatif du pays : +${this.code()}${name ? `, ${name}` : ""}`;
    });

    // Sans recherche : les pays voisins d'abord, puis tous les autres
    protected groups = computed(() => {
        const query = plain(this.search().trim());
        if (!query) {
            const frequent = FREQUENT_CODES.map((code) =>
                COUNTRY_LIST.find((country) => country.code === code),
            ).filter((country) => !!country);
            const others = COUNTRY_LIST.filter((country) => !FREQUENT_CODES.includes(country.code));
            return [
                { title: "Pays fréquents", countries: frequent },
                { title: "Autres pays", countries: others },
            ];
        }

        const digits = query.replace(/^(\+|00)/, "");
        const countries = COUNTRY_LIST.filter((country) =>
            /^\d+$/.test(digits)
                ? country.code.startsWith(digits)
                : plain(country.name).includes(query),
        );
        return countries.length ? [{ title: "", countries }] : [];
    });

    // Un indicatif absent de la liste reste utilisable
    protected customCode = computed(() => {
        const digits = this.search()
            .trim()
            .replace(/^(\+|00)/, "");
        return /^[1-9]\d{0,3}$/.test(digits) && !countryName(digits) ? digits : null;
    });

    protected show() {
        this.search.set("");
        this.open.set(true);
        this.box().nativeElement.showModal?.();
        // Sur téléphone, le clavier cacherait la liste : la recherche attend un appui
        if (window.matchMedia?.("(hover: hover)").matches) {
            setTimeout(() => this.searchBox()?.nativeElement.focus());
        }
    }

    protected close() {
        if (!this.open()) return;
        this.open.set(false);
        this.box().nativeElement.close?.();
        this.closed.emit();
    }

    protected choose(code: string) {
        this.picked.emit(code);
        this.close();
    }

    // Entrée choisit le premier résultat, sans envoyer le formulaire autour
    protected onEnter(event: Event) {
        event.preventDefault();
        const first = this.groups()[0]?.countries[0]?.code ?? this.customCode();
        if (this.search().trim() && first) this.choose(first);
    }

    // Un appui à côté de la fenêtre la ferme
    protected onBackdrop(event: MouseEvent) {
        if (event.target === this.box().nativeElement) this.close();
    }
}
