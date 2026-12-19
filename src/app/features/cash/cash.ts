import { Component, computed, inject, LOCALE_ID, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { AuthService } from "../../core/auth/auth.service";
import { CashSessionService } from "../../core/cash/cash-session.service";
import { MovementKind, summarizeMovements } from "../../core/cash/cash-movements";
import { NetworkService } from "../../core/offline/network.service";
import { SaleOutboxService } from "../../core/offline/sale-outbox.service";
import { PageHeader } from "../../layout/page-header/page-header";
import { Icon } from "../../shared/icon/icon";
import { OfflineEmpty } from "../../shared/offline-empty/offline-empty";
import { FcfaPipe } from "../../shared/pipes/fcfa.pipe";
import { CashMovementDialog } from "./cash-movement-dialog/cash-movement-dialog";
import { CashMovementList } from "./cash-movement-list/cash-movement-list";
import { CountCashDialog } from "./count-cash-dialog/count-cash-dialog";
import { TeamCash } from "./team-cash/team-cash";
import { ActionItem, ActionMenu } from "../../shared/action-menu/action-menu";
import { MoneyToggle } from "../../shared/money/money-toggle";
import { ShopDatePipe } from "../../shared/pipes/shop-date.pipe";
import { shopFormatDate } from "../../shared/shop-time";

// Heure à partir de laquelle on rappelle de compter la caisse
const COUNTING_REMINDER_HOUR = 19;

@Component({
    selector: "app-cash",
    imports: [
        MoneyToggle,
        RouterLink,
        ShopDatePipe,
        PageHeader,
        Icon,
        FcfaPipe,
        CashMovementList,
        CashMovementDialog,
        CountCashDialog,
        OfflineEmpty,
        TeamCash,
        ActionMenu,
    ],
    templateUrl: "./cash.html",
    styleUrl: "./cash.css",
})
export class Cash {
    private locale = inject(LOCALE_ID);
    todayLabel = shopFormatDate(new Date(), "EEE d MMM", this.locale);

    // La fiche d'une caisse ramène ici avec le bouton Retour
    protected backState = { backTo: "/cash", backLabel: "Retour à la caisse" };

    private cashService = inject(CashSessionService);
    protected auth = inject(AuthService);
    // Hors ligne la caisse se consulte seulement : compter et ajouter un mouvement demandent internet
    protected online = inject(NetworkService).online;
    protected outbox = inject(SaleOutboxService);

    today = rxResource({ stream: () => this.cashService.getToday() });
    mobileMoneyTotal = computed(() =>
        this.today.hasValue() ? this.today.value().mobileMoneyTotal : 0,
    );

    // Détail de la caisse affichée, du jour ou oubliée : mouvements et montants du comptage
    session = rxResource({
        params: () =>
            this.today.hasValue()
                ? (this.today.value().cash?.id ?? this.today.value().uncountedSession?.id)
                : undefined,
        stream: ({ params }) => this.cashService.getSession(params),
    });

    cash = computed(() => (this.today.hasValue() ? this.today.value().cash : null));
    // Jours passés jamais comptés : une ligne dans la carte, rien n'est bloqué ; compter les règle tous
    uncounted = computed(() =>
        this.today.hasValue() ? this.today.value().uncountedSession : null,
    );
    forgotten = computed(() => {
        if (this.isCounted()) return null;
        const days = this.uncounted()?.days ?? 0;
        if (days === 0) return null;
        return days === 1 ? "Pas comptée depuis hier" : `Pas comptée depuis ${days} jours`;
    });
    // Fond gardé pour demain (réglages)
    rules = computed(() => (this.today.hasValue() ? this.today.value().cashRules : undefined));
    // Fond de départ tant que la caisse du jour n'existe pas
    expectedOpening = computed(() =>
        this.today.hasValue() ? this.today.value().expectedOpening : null,
    );
    isOpen = computed(() => this.cash()?.status === "OPEN");
    // Tiroir vide (montant connu et nul) : le retrait reste visible mais désactivé.
    emptyDrawer = computed(() => {
        const amount = this.cash()?.balance ?? this.expectedOpening();
        return amount !== null && amount !== undefined && amount <= 0;
    });
    // Un tiroir ne contient jamais moins que rien
    drawer = computed(() => Math.max(0, this.cash()?.balance ?? 0));
    // Le détail du calcul reste caché : la phrase du haut suffit
    showCalc = signal(false);
    // Téléphone : mouvements du jour pliés sous la carte (toujours ouverts sur ordinateur)
    showMoves = signal(false);
    // Rectifier un comptage est rare : rangé dans « … » (admin)
    protected countItems: ActionItem[] = [
        { id: "recount", label: "Rectifier le comptage", icon: "edit" },
    ];
    isCounted = computed(() => this.cash()?.status === "CLOSED");

    // Le soir, ou s'il reste des jours oubliés, le bouton Compter se met en avant
    countingTime = computed(
        () =>
            this.isOpen() &&
            (new Date().getHours() >= COUNTING_REMINDER_HOUR || !!this.forgotten()),
    );

    // Comptée puis rouverte par une vente : le comptage reste affiché, avec ce qui a bougé depuis
    lastCount = computed(() => {
        const cash = this.cash();
        if (!this.isOpen() || !cash?.lastCountedAt) return null;
        const amount = cash.lastCountedAmount ?? cash.actualAmount;
        if (amount === null || amount === undefined) return null;
        return {
            amount,
            at: cash.lastCountedAt,
            date: this.relativeDate(cash.lastCountedAt),
        };
    });

    private relativeDate(value: string) {
        const countedDay = shopFormatDate(value, "yyyy-MM-dd", this.locale);
        const today = shopFormatDate(new Date(), "yyyy-MM-dd", this.locale);
        if (countedDay === today) return "aujourd'hui";

        const [year, month, day] = today.split("-").map(Number);
        const yesterday = new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
        if (countedDay === yesterday) return "hier";
        return shopFormatDate(value, "d MMMM y", this.locale);
    }

    movements = computed(() => (this.session.hasValue() ? this.session.value().movements : []));
    // Mobile Money apparaît dans l'activité, mais reste exclu du calcul du tiroir.
    activities = computed(() => {
        if (!this.session.hasValue()) return [];
        return [...this.movements(), ...(this.session.value().mobile_money_sales ?? [])].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );
    });
    // Les plus récents en premier, comme un ticket de caisse qui défile
    latest = this.activities;
    summary = computed(() => summarizeMovements(this.movements()));

    // Sorti du tiroir sans être une dépense : remboursements et retraits
    withdrawn = computed(() => {
        const { refunds, withdrawals } = this.summary();
        return refunds + withdrawals;
    });

    // La fiche de sa propre caisse ouverte renvoie ici : pas de lien dans ce cas
    hasSheet = computed(() => {
        if (!this.session.hasValue()) return false;
        const { status, opened_by } = this.session.value();
        return status !== "OPEN" || opened_by !== this.auth.user()?.id;
    });

    // Ligne du résumé touchée : la liste défile jusqu'aux mouvements de ce groupe et les colore
    picked = signal<MovementKind | null>(null);

    pick(kind: MovementKind) {
        this.picked.set(this.picked() === kind ? null : kind);
        this.showMoves.set(true);
        document
            .getElementById("movements")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    // Les caisses des autres personnes (admin)
    private team = viewChild(TeamCash);

    // Caisse comptée avec un écart dont la raison n'est pas encore donnée
    reasonMissing = computed(() => {
        if (!this.isCounted() || !this.session.hasValue()) return false;
        const { difference, closing_note } = this.session.value();
        return difference !== null && difference !== 0 && !closing_note;
    });

    reload() {
        this.today.reload();
        this.session.reload();
        this.team()?.reload();
    }
}
