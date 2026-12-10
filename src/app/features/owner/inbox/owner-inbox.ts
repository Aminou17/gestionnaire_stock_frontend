import { Component, computed, effect, inject, untracked } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { map } from "rxjs";

import { OwnerAnnouncement } from "../../../core/announcements/announcement.model";
import { AnnouncementService } from "../../../core/announcements/announcement.service";
import { HelpRequest, helpReasonLabel } from "../../../core/help/help.model";
import { HelpService } from "../../../core/help/help.service";
import { OwnerThreadFilter, SupportThread } from "../../../core/support/support.model";
import { SupportService } from "../../../core/support/support.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { EmptyState } from "../../../shared/empty-state/empty-state";
import { Icon } from "../../../shared/icon/icon";
import { IconName } from "../../../shared/icon/icons";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";
import { AnnouncementDetail } from "../announcements/announcement-detail/announcement-detail";
import { HelpRequestDetail } from "../help-requests/help-request-detail";
import { InboxList } from "./inbox-list";
import { ThreadDetail } from "./thread-detail/thread-detail";

export type InboxTab = "boutiques" | "sans-compte" | "annonces";
export type InboxFilter = "a-traiter" | "non-lus" | "tous";

// Une ligne de la liste, quelle que soit sa source
interface InboxRow {
    id: number;
    title: string;
    subtitle: string;
    preview: string;
    date: string;
    initial: string;
    icon: IconName | null;
    // Teinte de l'initiale : bleue tant qu'il reste quelque chose à faire
    tone: "primary" | "violet" | null;
    // Pastille : bleue pour un message non lu, orange pour une demande à traiter
    dot: "primary" | "warning" | null;
    done: boolean;
    badge: { label: string; tone: "violet" | "success" } | null;
}

const TABS: { id: InboxTab; label: string }[] = [
    { id: "boutiques", label: "Boutiques" },
    { id: "sans-compte", label: "Sans compte" },
    { id: "annonces", label: "Annonces" },
];

// Les anciennes adresses (?onglet=envoyes, ?onglet=recus) mènent au bon onglet
const readTab = (value: string | null): InboxTab => {
    if (value === "sans-compte") return value;
    if (value === "annonces" || value === "envoyes") return "annonces";
    return "boutiques";
};

const readFilter = (value: string | null, tab: InboxTab): InboxFilter => {
    if (value === "tous") return value;
    if (value === "non-lus" && tab === "boutiques") return value;
    return "a-traiter";
};

const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

const isThisYear = (iso: string) => new Date(iso).getFullYear() === new Date().getFullYear();

// La boîte de messages du propriétaire, comme Front ou Help Scout : la liste à gauche,
// l'élément ouvert à droite ; sur téléphone, l'un puis l'autre.
// Tout l'état est dans l'adresse (?onglet=sans-compte&filtre=tous&id=4) : le retour du téléphone
// et les liens des e-mails ouvrent le bon écran.
@Component({
    selector: "app-owner-inbox",
    imports: [
        ShopDatePipe,
        RouterLink,
        PageHeader,
        EmptyState,
        Icon,
        ThreadDetail,
        HelpRequestDetail,
        AnnouncementDetail,
    ],
    templateUrl: "./owner-inbox.html",
    styleUrl: "./owner-inbox.css",
    host: { "[class.has-detail]": "selectedId() !== null" },
})
export class OwnerInbox {
    protected support = inject(SupportService);
    protected help = inject(HelpService);
    private announcements = inject(AnnouncementService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);

    protected tabs = TABS;

    private query = toSignal(this.route.queryParamMap, {
        initialValue: this.route.snapshot.queryParamMap,
    });

    protected tab = computed(() => readTab(this.query().get("onglet")));
    protected filter = computed(() => readFilter(this.query().get("filtre"), this.tab()));
    protected selectedId = computed(() => {
        const id = Number(this.query().get("id"));
        return Number.isInteger(id) && id > 0 ? id : null;
    });

    // Adresse de la liste sans élément ouvert : le bouton retour du téléphone y mène
    protected listUrl = computed(() =>
        this.router.serializeUrl(
            this.router.createUrlTree(["/owner/support"], {
                queryParams: this.params(this.tab(), this.filter(), null),
            }),
        ),
    );

    private threads = new InboxList<SupportThread>((page) =>
        this.support.getOwnerThreads(this.threadFilter(), page),
    );

    private requests = new InboxList<HelpRequest>((page) =>
        this.help.getRequests(this.filter() === "tous" ? "ALL" : "OPEN", page),
    );

    private sent = new InboxList<OwnerAnnouncement>((page) => this.announcements.getSent(page));

    protected list = computed(() => {
        const tab = this.tab();
        if (tab === "sans-compte") return this.requests;
        if (tab === "annonces") return this.sent;
        return this.threads;
    });

    protected rows = computed<InboxRow[]>(() => {
        const tab = this.tab();
        if (tab === "sans-compte") return this.requests.items().map(requestRow);
        if (tab === "annonces") return this.sent.items().map(announcementRow);
        return this.threads.items().map(threadRow);
    });

    constructor() {
        this.refreshCounts();

        // Un autre onglet ou un autre filtre recharge la liste depuis la première page
        effect(() => {
            const list = this.list();
            this.filter();
            untracked(() => list.load());
        });
    }

    private threadFilter(): OwnerThreadFilter {
        const filter = this.filter();
        if (filter === "non-lus") return "unread";
        return filter === "tous" ? "all" : "open";
    }

    // Les valeurs par défaut ne s'écrivent pas dans l'adresse
    private params(tab: InboxTab, filter: InboxFilter, id: number | null) {
        return {
            onglet: tab === "boutiques" ? null : tab,
            filtre: filter === "a-traiter" ? null : filter,
            id,
        };
    }

    private go(tab: InboxTab, filter: InboxFilter, id: number | null, replaceUrl = false) {
        this.router.navigate(["/owner/support"], {
            queryParams: this.params(tab, filter, id),
            replaceUrl,
        });
    }

    private refreshCounts() {
        this.support.refreshUnread("owner");
        this.help.refreshOpen();
    }

    protected selectTab(tab: InboxTab) {
        if (tab !== this.tab()) this.go(tab, "a-traiter", null, true);
    }

    protected selectFilter(filter: InboxFilter) {
        this.go(this.tab(), filter, this.selectedId(), true);
    }

    protected open(row: InboxRow) {
        this.go(this.tab(), this.filter(), row.id);
    }

    protected dateFormat(iso: string) {
        if (isToday(iso)) return "HH:mm";
        return isThisYear(iso) ? "d MMM" : "d MMM y";
    }

    protected emptyTitle() {
        if (this.tab() === "annonces") return "Aucune annonce";
        if (this.filter() === "non-lus") return "Aucun message non lu";
        if (this.filter() === "tous") {
            return this.tab() === "boutiques" ? "Aucune conversation" : "Aucune demande";
        }
        return "Tout est traité";
    }

    // La conversation ouverte est lue : sa pastille s'éteint sans recharger la liste
    protected markRead(id: number) {
        this.threads.items.update((items) =>
            items.map((t) => (t.id === id ? { ...t, owner_unread: false } : t)),
        );
    }

    protected reload() {
        this.list().load();
        this.refreshCounts();
    }

    // Traité, au suivant : sur ordinateur, l'élément suivant de la liste s'ouvre tout seul,
    // comme dans Front ou Superhuman. Sur téléphone, on revient à la liste.
    protected next() {
        const ids = this.rows().map((row) => row.id);
        const index = ids.indexOf(this.selectedId() ?? -1);
        const following = ids[index + 1] ?? ids[index - 1] ?? null;
        const phone = window.matchMedia("(max-width: 899px)").matches;

        this.reload();
        this.go(this.tab(), this.filter(), phone ? null : following, true);
    }

    protected afterCancel() {
        this.reload();
        this.go(this.tab(), this.filter(), null, true);
    }
}

function threadRow(t: SupportThread): InboxRow {
    return {
        id: t.id,
        title: t.shop_name ?? "",
        subtitle: t.subject,
        preview: t.last_message ?? "",
        date: t.updated_at,
        initial: (t.shop_name ?? "?").charAt(0),
        icon: null,
        tone: t.status === "OPEN" ? "primary" : null,
        dot: t.owner_unread ? "primary" : null,
        done: t.status === "CLOSED",
        badge: t.status === "CLOSED" ? { label: "Traité", tone: "success" } : null,
    };
}

function requestRow(r: HelpRequest): InboxRow {
    return {
        id: r.id,
        title: r.name,
        subtitle: r.shop_name
            ? `${helpReasonLabel(r.reason)} · ${r.shop_name}`
            : helpReasonLabel(r.reason),
        preview: r.message,
        date: r.created_at,
        initial: r.name.charAt(0),
        icon: null,
        tone: r.status === "OPEN" ? "primary" : null,
        dot: r.status === "OPEN" ? "warning" : null,
        done: r.status === "CLOSED",
        badge: r.status === "CLOSED" ? { label: "Traité", tone: "success" } : null,
    };
}

function announcementRow(a: OwnerAnnouncement): InboxRow {
    const shops = `${a.total} ${a.total > 1 ? "boutiques" : "boutique"}`;

    return {
        id: a.id,
        title: a.subject,
        subtitle: a.scheduled ? shops : `${shops} · lue par ${a.read}`,
        preview: a.body,
        date: a.send_at,
        initial: "",
        icon: "megaphone",
        tone: a.scheduled ? "violet" : "primary",
        dot: null,
        done: false,
        badge: a.scheduled ? { label: "Programmée", tone: "violet" } : null,
    };
}
