import { HttpErrorResponse } from "@angular/common/http";
import { DatePipe } from "@angular/common";
import { Component, computed, effect, ElementRef, inject, signal, viewChild } from "@angular/core";
import { rxResource, toSignal } from "@angular/core/rxjs-interop";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { map } from "rxjs";

import { SupportSide, SupportThread } from "../../core/support/support.model";
import { HelpService } from "../../core/help/help.service";
import { SupportService } from "../../core/support/support.service";
import { Announcements } from "../owner/announcements/announcements";
import { HelpRequests } from "../owner/help-requests/help-requests";
import { AuthService } from "../../core/auth/auth.service";
import { PageHeader } from "../../layout/page-header/page-header";
import { MessageTabs } from "../messages/message-tabs/message-tabs";
import { BackLink } from "../../shared/back-link/back-link";
import { EmptyState } from "../../shared/empty-state/empty-state";
import { Icon } from "../../shared/icon/icon";

type Filter = "open" | "closed";

// Onglets du propriétaire : conversations reçues des boutiques, envois aux boutiques,
// et demandes envoyées depuis la page de connexion (sans compte)
type OwnerTab = "recus" | "envoyes" | "sans-compte";

const OWNER_TABS: { id: OwnerTab; label: string }[] = [
    { id: "recus", label: "Reçus" },
    { id: "envoyes", label: "Envoyés" },
    { id: "sans-compte", label: "Sans compte" },
];

const readTab = (value: string | null): OwnerTab =>
    value === "envoyes" || value === "sans-compte" ? value : "recus";

export const MAX_MESSAGE = 2000;

// La messagerie d'assistance : liste des conversations à gauche, conversation à droite.
// Les utilisateurs d'une boutique écrivent au support ; le propriétaire lit et répond.
// Sur téléphone on voit l'un ou l'autre.
@Component({
    selector: "app-support-inbox",
    imports: [
        DatePipe,
        FormsModule,
        RouterLink,
        BackLink,
        PageHeader,
        Icon,
        EmptyState,
        HelpRequests,
        Announcements,
        MessageTabs,
    ],
    templateUrl: "./support-inbox.html",
    styleUrl: "./support-inbox.css",
})
export class SupportInbox {
    private support = inject(SupportService);
    protected help = inject(HelpService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);

    protected maxMessage = MAX_MESSAGE;

    protected side: SupportSide = this.route.snapshot.data["side"];
    protected isOwner = this.side === "owner";
    // Les onglets "nouvelles / conversations" sont pour l'administrateur d'une boutique
    protected showTabs = !this.isOwner && inject(AuthService).isAdmin();
    protected base = this.isOwner ? "/owner/support" : "/support";

    // "new" ouvre le formulaire d'un nouveau message
    private idParam = toSignal(this.route.paramMap.pipe(map((params) => params.get("id"))), {
        initialValue: this.route.snapshot.paramMap.get("id"),
    });
    protected composing = this.route.snapshot.data["compose"] === true;
    protected threadId = computed(() => {
        const id = Number(this.idParam());
        return Number.isInteger(id) && id > 0 ? id : null;
    });

    // L'onglet est dans l'adresse (?onglet=envoyes) : le retour d'un envoi y ramène,
    // et les anciennes adresses /owner/help et /owner/announcements y redirigent
    protected ownerTabs = OWNER_TABS;
    protected tab = toSignal(
        this.route.queryParamMap.pipe(map((params) => readTab(params.get("onglet")))),
        { initialValue: readTab(this.route.snapshot.queryParamMap.get("onglet")) },
    );

    protected filter = signal<Filter>("open");

    protected threads = rxResource({ stream: () => this.support.getThreads(this.side) });

    protected thread = rxResource({
        params: () => this.threadId() ?? undefined,
        stream: ({ params }) => this.support.getThread(this.side, params),
    });

    protected list = computed(() => {
        const all = this.threads.hasValue() ? this.threads.value() : [];
        return all.filter((t) =>
            this.filter() === "closed" ? t.status === "CLOSED" : t.status === "OPEN",
        );
    });

    // Pastille de l'onglet Reçus : les conversations que le propriétaire n'a pas encore lues
    protected unreadCount = computed(
        () =>
            (this.threads.hasValue() ? this.threads.value() : []).filter((t) => t.owner_unread)
                .length,
    );

    protected openCount = computed(
        () =>
            (this.threads.hasValue() ? this.threads.value() : []).filter((t) => t.status === "OPEN")
                .length,
    );

    protected reply = signal("");
    // Un message peut arriver prérempli depuis une autre page (Abonnement : "J'ai payé…")
    private draft = this.route.snapshot.queryParamMap;
    protected subject = signal((this.draft.get("sujet") ?? "").slice(0, 120));
    protected newMessage = signal((this.draft.get("message") ?? "").slice(0, MAX_MESSAGE));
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
    }

    protected isUnread(thread: SupportThread) {
        return this.isOwner ? thread.owner_unread : thread.user_unread;
    }

    protected selectTab(tab: OwnerTab) {
        this.error.set(null);
        this.router.navigate([this.base], {
            queryParams: { onglet: tab === "recus" ? null : tab },
            replaceUrl: true,
        });
    }

    protected open(thread: SupportThread) {
        this.error.set(null);
        this.router.navigate([this.base, thread.id]);
    }

    protected title() {
        return this.isOwner || this.showTabs ? "Messages" : "Assistance";
    }

    protected subtitle() {
        return this.isOwner || this.showTabs ? undefined : "Réponse en moins de 3 h en général";
    }

    private fail(err: HttpErrorResponse) {
        this.sending.set(false);
        this.error.set(
            err.status === 0
                ? "Impossible de joindre le serveur. Vérifiez votre connexion."
                : (err.error?.message ?? "Une erreur est survenue, réessayez."),
        );
    }

    protected sendReply() {
        const id = this.threadId();
        const message = this.reply().trim();
        if (!id || !message || this.sending()) return;

        this.sending.set(true);
        this.error.set(null);

        this.support.sendMessage(this.side, id, message).subscribe({
            next: () => {
                this.sending.set(false);
                this.reply.set("");
                this.thread.reload();
                this.threads.reload();
            },
            error: (err: HttpErrorResponse) => this.fail(err),
        });
    }

    protected createThread() {
        const subject = this.subject().trim();
        const message = this.newMessage().trim();
        if (!subject || !message || this.sending()) return;

        this.sending.set(true);
        this.error.set(null);

        this.support.createThread(subject, message).subscribe({
            next: (thread) => {
                this.sending.set(false);
                this.subject.set("");
                this.newMessage.set("");
                this.threads.reload();
                // La conversation créée prend la place du formulaire dans l'historique
                this.router.navigate([this.base, thread.id], { replaceUrl: true });
            },
            error: (err: HttpErrorResponse) => this.fail(err),
        });
    }

    protected toggleStatus() {
        if (!this.thread.hasValue()) return;
        const { id, status } = this.thread.value();

        this.support.setStatus(id, status === "OPEN" ? "CLOSED" : "OPEN").subscribe({
            next: () => {
                this.thread.reload();
                this.threads.reload();
            },
            error: (err: HttpErrorResponse) => this.fail(err),
        });
    }

    // Ctrl+Entrée ou Cmd+Entrée envoie, Entrée seule saute une ligne
    protected onKeydown(event: KeyboardEvent, action: "reply" | "create") {
        if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;

        event.preventDefault();
        if (action === "reply") this.sendReply();
        else this.createThread();
    }
}
