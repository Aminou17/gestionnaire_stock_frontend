import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, input, output, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { helpReasonLabel } from "../../../core/help/help.model";
import { HelpService } from "../../../core/help/help.service";
import { BackLink } from "../../../shared/back-link/back-link";
import { Icon } from "../../../shared/icon/icon";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";
import { ReplyBox } from "../inbox/reply-box/reply-box";

// Demande envoyée depuis la page /help par une personne sans accès à son compte.
// La réponse part par e-mail à l'adresse laissée, et la demande passe en traitée.
@Component({
    selector: "app-help-request-detail",
    imports: [ShopDatePipe, BackLink, Icon, ReplyBox],
    templateUrl: "./help-request-detail.html",
    styleUrl: "../inbox/conversation.css",
})
export class HelpRequestDetail {
    private help = inject(HelpService);

    id = input.required<number>();
    back = input.required<string>();

    changed = output<void>();
    done = output<void>();

    protected request = rxResource({
        params: () => this.id(),
        stream: ({ params }) => this.help.getRequest(params),
    });

    protected reasonLabel = helpReasonLabel;

    protected reply = signal("");
    protected sending = signal(false);
    protected error = signal<string | null>(null);

    private fail(err: HttpErrorResponse, fallback: string) {
        this.sending.set(false);
        this.error.set(err.error?.message ?? fallback);
    }

    // Une réponse envoyée range la demande : on passe à la suivante
    private finish() {
        this.sending.set(false);
        this.reply.set("");
        this.request.reload();
        this.help.refreshOpen();
        this.done.emit();
    }

    protected send(text: string) {
        this.sending.set(true);
        this.error.set(null);

        this.help.reply(this.id(), text).subscribe({
            next: () => this.finish(),
            error: (err: HttpErrorResponse) => this.fail(err, "Impossible d'envoyer la réponse."),
        });
    }

    // Classer sans répondre, ou rouvrir une demande traitée
    protected toggleStatus() {
        if (!this.request.hasValue()) return;

        const closing = this.request.value().status === "OPEN";
        this.error.set(null);

        this.help.setStatus(this.id(), closing ? "CLOSED" : "OPEN").subscribe({
            next: () => {
                if (closing) {
                    this.finish();
                    return;
                }
                this.request.reload();
                this.help.refreshOpen();
                this.changed.emit();
            },
            error: (err: HttpErrorResponse) => this.fail(err, "Impossible de changer l'état."),
        });
    }
}
