import { HttpErrorResponse } from "@angular/common/http";
import {
    Component,
    computed,
    effect,
    ElementRef,
    inject,
    input,
    LOCALE_ID,
    output,
    signal,
    viewChild,
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { SupportService } from "../../../../core/support/support.service";
import { BackLink } from "../../../../shared/back-link/back-link";
import { groupByDay } from "../../../../shared/day-label";
import { Icon } from "../../../../shared/icon/icon";
import { ShopDatePipe } from "../../../../shared/pipes/shop-date.pipe";
import { ReplyBox } from "../reply-box/reply-box";

// Une conversation avec une boutique : les messages par jour, la réponse en bas,
// et le bouton Traité qui range la conversation
@Component({
    selector: "app-thread-detail",
    imports: [ShopDatePipe, RouterLink, BackLink, Icon, ReplyBox],
    templateUrl: "./thread-detail.html",
    styleUrl: "../conversation.css",
})
export class ThreadDetail {
    private support = inject(SupportService);
    private locale = inject(LOCALE_ID);

    id = input.required<number>();
    back = input.required<string>();

    // markedRead : la conversation est lue ; changed : la liste doit se recharger ;
    // done : la conversation vient d'être traitée
    markedRead = output<number>();
    changed = output<void>();
    done = output<void>();

    protected thread = rxResource({
        params: () => this.id(),
        stream: ({ params }) => this.support.getThread("owner", params),
    });

    protected days = computed(() =>
        this.thread.hasValue() ? groupByDay(this.thread.value().messages, this.locale) : [],
    );

    protected reply = signal("");
    protected sending = signal(false);
    protected error = signal<string | null>(null);

    private scroller = viewChild<ElementRef<HTMLElement>>("scroller");

    constructor() {
        // La conversation s'ouvre sur le dernier message
        effect(() => {
            if (!this.thread.hasValue()) return;
            setTimeout(() => {
                const el = this.scroller()?.nativeElement;
                if (el) el.scrollTop = el.scrollHeight;
            });
        });

        // Ouvrir une conversation la marque lue : la pastille de la liste disparaît
        effect(() => {
            if (this.thread.hasValue()) this.markedRead.emit(this.thread.value().id);
        });
    }

    private fail(err: HttpErrorResponse) {
        this.sending.set(false);
        this.error.set(
            err.status === 0
                ? "Impossible de joindre le serveur. Vérifiez votre connexion."
                : (err.error?.message ?? "Une erreur est survenue, réessayez."),
        );
    }

    protected send(message: string) {
        this.sending.set(true);
        this.error.set(null);

        this.support.sendMessage("owner", this.id(), message).subscribe({
            next: () => {
                this.sending.set(false);
                this.reply.set("");
                this.thread.reload();
                this.changed.emit();
            },
            error: (err: HttpErrorResponse) => this.fail(err),
        });
    }

    protected toggleStatus() {
        if (!this.thread.hasValue()) return;

        const closing = this.thread.value().status === "OPEN";
        this.error.set(null);

        this.support.setStatus(this.id(), closing ? "CLOSED" : "OPEN").subscribe({
            next: () => {
                this.thread.reload();
                if (closing) this.done.emit();
                else this.changed.emit();
            },
            error: (err: HttpErrorResponse) => this.fail(err),
        });
    }
}
