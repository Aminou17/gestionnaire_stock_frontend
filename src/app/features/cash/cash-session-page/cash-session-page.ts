import { formatDate } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { Component, LOCALE_ID, computed, effect, inject, signal } from "@angular/core";
import { rxResource, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { map } from "rxjs";

import { getBackLink } from "../../../core/back-link";
import { CashSessionService } from "../../../core/cash/cash-session.service";
import { MovementKind, summarizeMovements } from "../../../core/cash/cash-movements";
import { NetworkService } from "../../../core/offline/network.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { OfflineEmpty } from "../../../shared/offline-empty/offline-empty";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { CashMovementList } from "../cash-movement-list/cash-movement-list";
import { CountCashDialog } from "../count-cash-dialog/count-cash-dialog";
import { ActionItem, ActionMenu } from "../../../shared/action-menu/action-menu";
import { AuthService } from "../../../core/auth/auth.service";
import { ShopSettingsService } from "../../../core/shop/shop-settings.service";
import { MoneyToggle } from "../../../shared/money/money-toggle";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";
import { shopFormatDate } from "../../../shared/shop-time";

@Component({
    selector: "app-cash-session-page",
    imports: [
        MoneyToggle,
        RouterLink,
        ShopDatePipe,
        PageHeader,
        Icon,
        FcfaPipe,
        CashMovementList,
        CountCashDialog,
        ActionMenu,
        OfflineEmpty,
    ],
    templateUrl: "./cash-session-page.html",
    // Mêmes styles que la page Caisse : la fiche montre la même carte
    styleUrls: ["../cash.css", "./cash-session-page.css"],
    host: { "[class.ticket-mode]": "ticketMode()" },
})
export class CashSessionPage {
    private cashService = inject(CashSessionService);
    protected auth = inject(AuthService);
    protected online = inject(NetworkService).online;
    protected shopName = inject(ShopSettingsService).shopName;

    private router = inject(Router);

    // Retour vers la page d'où l'on vient (Caisse ou Historique), sinon l'historique ;
    // le gérant n'a pas d'historique : il revient à la caisse
    private back = this.auth.isAdmin()
        ? getBackLink("/cash/sessions", "Retour à l'historique")
        : getBackLink("/cash", "Retour à la caisse");
    protected backUrl = this.router.serializeUrl(this.back.link);
    protected backLabel = this.back.label;

    private id = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => Number(p.get("id")))), {
        requireSync: true,
    });

    session = rxResource({
        params: () => this.id(),
        stream: ({ params }) => this.cashService.getSession(params),
    });

    private locale = inject(LOCALE_ID);

    data = computed(() => (this.session.hasValue() ? this.session.value() : undefined));

    title = computed(() => {
        const session = this.data();
        return session ? formatDate(session.session_date, "d MMMM y", this.locale) : "Caisse";
    });
    summary = computed(() => summarizeMovements(this.data()?.movements ?? []));
    // Les plus récents en premier, comme sur la page Caisse
    latest = computed(() => [...(this.data()?.movements ?? [])].reverse());

    // Un tiroir ne contient jamais moins que rien
    drawer = computed(() => {
        const cash = this.data();
        return Math.max(0, cash?.status === "OPEN" ? (cash.current_amount ?? cash.theoretical_amount ?? 0) : (cash?.theoretical_amount ?? 0));
    });
    // Comme sur la page Caisse : le calcul et la liste restent pliés
    showCalc = signal(false);
    showMoves = signal(false);

    // Lignes du calcul après les ventes, avec les mêmes mots que la page Caisse
    outLines = computed(() => {
        const s = this.summary();
        const lines: { kind: MovementKind; label: string; amount: number; in: boolean }[] = [
            { kind: "deposit", label: "Argent mis", amount: s.deposits, in: true },
            { kind: "expense", label: "Dépenses", amount: s.expenses, in: false },
            { kind: "order", label: "Frais de commande", amount: s.orderCosts, in: false },
            {
                kind: "withdrawal",
                label: "Argent pris ou rendu",
                amount: s.refunds + s.withdrawals,
                in: false,
            },
        ];
        return lines;
    });

    // Ligne du calcul touchée : la liste s'ouvre et colore les mouvements de ce groupe
    picked = signal<MovementKind | null>(null);

    pick(kind: MovementKind) {
        this.picked.set(this.picked() === kind ? null : kind);
        this.showMoves.set(true);
        document
            .getElementById("movements")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    // « à 21:30 » le jour même, « le 7 décembre à 09:15 » si le comptage s'est fait plus tard
    countedWhen = computed(() => {
        const cash = this.data();
        if (!cash?.closed_at) return "";
        const sameDay = shopFormatDate(cash.closed_at, "yyyy-MM-dd", this.locale) === cash.session_date;
        return shopFormatDate(
            cash.closed_at,
            sameDay ? "'à' HH:mm" : "'le' d MMMM 'à' HH:mm",
            this.locale,
        );
    });

    // Écart sans raison : la personne de la caisse ou le propriétaire la donne
    canGiveReason = computed(() => {
        const cash = this.data();
        return (
            !!cash &&
            this.online() &&
            cash.status === "CLOSED" &&
            !cash.counted_with_date &&
            !!cash.difference &&
            !cash.closing_note &&
            (this.auth.isAdmin() || cash.opened_by === this.auth.user()?.id)
        );
    });

    protected countItems: ActionItem[] = [
        { id: "recount", label: "Rectifier le comptage", icon: "edit" },
    ];

    constructor() {
        // Sa propre caisse encore ouverte se suit sur la page Caisse : cette fiche n'apporterait rien
        effect(() => {
            const cash = this.data();
            if (cash?.status === "OPEN" && cash.opened_by === this.auth.user()?.id) {
                void this.router.navigateByUrl("/cash", { replaceUrl: true });
            }
        });
    }

    notFound = computed(() => {
        const err = this.session.error();
        return err instanceof HttpErrorResponse && (err.status === 404 || err.status === 400);
    });

    // Le ticket étroit remplace la page le temps de l'impression
    ticketMode = signal(false);

    printTicket() {
        this.ticketMode.set(true);

        setTimeout(() => {
            window.print();
            this.ticketMode.set(false);
        });
    }

    // Le gérant ne voit que sa caisse du jour et ses jours pas comptés : les autres sont pour l'administrateur
    errorMessage = computed(() => {
        if (!this.notFound()) return "Impossible de charger cette caisse.";
        return this.auth.isAdmin()
            ? "Cette caisse est introuvable."
            : "Cette caisse n'est visible que par l'administrateur.";
    });

    // « Ma caisse » pour la sienne, « Caisse d'Adam » pour celle d'un autre
    heading = computed(() => {
        const cash = this.data();
        if (!cash) return "Caisse";
        if (cash.opened_by === this.auth.user()?.id) return "Ma caisse";
        return cash.opened_by_name ? `Caisse ${this.ofName(cash.opened_by_name)}` : "Caisse";
    });

    // « par vous » quand on a compté soi-même
    countedBy = computed(() => {
        const cash = this.data();
        if (!cash?.closed_by_name) return "";
        return cash.closed_by === this.auth.user()?.id ? "par vous" : `par ${this.firstName(cash.closed_by_name)}`;
    });

    firstName(name: string) {
        return name.trim().split(/\s+/)[0];
    }

    // « d'Adam », « de Moussa »
    ofName(name: string) {
        const first = this.firstName(name);
        return /^[aeiouyàâéèêëîïôûh]/i.test(first) ? `d'${first}` : `de ${first}`;
    }
}
