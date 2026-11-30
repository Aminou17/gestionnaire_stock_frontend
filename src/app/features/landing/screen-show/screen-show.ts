import {
    afterNextRender,
    Component,
    computed,
    DestroyRef,
    effect,
    ElementRef,
    inject,
    input,
    signal,
    viewChild,
} from "@angular/core";

import { Icon } from "../../../shared/icon/icon";

type Device = "computer" | "phone";

const DELAY_MS = 5000;

// Une même page du logiciel, une seule image à la fois : ordinateur puis téléphone en alternance.
// Sur un petit écran, le téléphone d'abord, sans alternance : la page ne bouge pas toute seule.
@Component({
    selector: "app-screen-show",
    imports: [Icon],
    templateUrl: "./screen-show.html",
    styleUrl: "./screen-show.css",
})
export class ScreenShow {
    private host = inject<ElementRef<HTMLElement>>(ElementRef);
    private destroyRef = inject(DestroyRef);

    // Nom des fichiers : /landing/ecran-<name>-ordi.webp et /landing/ecran-<name>-tel.webp
    name = input.required<string>();
    label = input.required<string>();

    private small = window.matchMedia?.("(max-width: 639px)").matches ?? false;
    private first: Device = this.small ? "phone" : "computer";

    protected device = signal<Device>(this.first);
    protected playing = signal(false);
    protected zoomed = signal(false);
    protected path = computed(() => `/landing/ecran-${this.name()}`);

    private dialog = viewChild<ElementRef<HTMLDialogElement>>("zoom");
    private timer?: ReturnType<typeof setInterval>;
    private visible = false;
    private picked = false;

    constructor() {
        // Une autre page est choisie : on repart du premier appareil
        effect(() => {
            this.name();
            this.device.set(this.first);
            this.restart();
        });

        afterNextRender(() => this.watchVisibility());
        this.destroyRef.onDestroy(() => clearInterval(this.timer));
    }

    protected select(device: Device) {
        this.picked = true;
        this.stop();
        this.device.set(device);
    }

    protected openZoom() {
        this.picked = true;
        this.stop();
        this.zoomed.set(true);
        this.dialog()?.nativeElement.showModal();
    }

    // Le diaporama avance seulement quand il est à l'écran, et s'arrête dès que le visiteur choisit
    private watchVisibility() {
        if (this.small || typeof IntersectionObserver === "undefined") return;
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

        const observer = new IntersectionObserver(
            (entries) => {
                this.visible = entries[entries.length - 1].isIntersecting;
                this.restart();
            },
            { threshold: 0.4 },
        );
        observer.observe(this.host.nativeElement);
        this.destroyRef.onDestroy(() => observer.disconnect());
    }

    private restart() {
        this.stop();
        if (!this.visible || this.picked) return;

        this.playing.set(true);
        this.timer = setInterval(() => {
            this.device.update((device) => (device === "computer" ? "phone" : "computer"));
        }, DELAY_MS);
    }

    private stop() {
        clearInterval(this.timer);
        this.playing.set(false);
    }
}
