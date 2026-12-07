import { formatDate } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { Component, LOCALE_ID, computed, effect, inject, signal } from "@angular/core";
import { rxResource, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { map } from "rxjs";

import { getBackLink } from "../../../core/back-link";
import { CashSessionService } from "../../../core/cash/cash-session.service";
import { summarizeMovements } from "../../../core/cash/cash-movements";
import { NetworkService } from "../../../core/offline/network.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { OfflineEmpty } from "../../../shared/offline-empty/offline-empty";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { CashMovementList } from "../cash-movement-list/cash-movement-list";
import { CountCashDialog } from "../count-cash-dialog/count-cash-dialog";
import { CashMovementDialog } from "../cash-movement-dialog/cash-movement-dialog";
import { AuthService } from "../../../core/auth/auth.service";
import { ShopSettingsService } from "../../../core/shop/shop-settings.service";
import { MoneyToggle } from "../../../shared/money/money-toggle";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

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
        CashMovementDialog,
        OfflineEmpty,
    ],
    templateUrl: "./cash-session-page.html",
    styleUrl: "./cash-session-page.css",
    host: { "[class.ticket-mode]": "ticketMode()" },
})
export class CashSessionPage {
    private cashService = inject(CashSessionService);
    protected auth = inject(AuthService);
    protected online = inject(NetworkService).online;
    protected shopName = inject(ShopSettingsService).shopName;

    private router = inject(Router);

    // Retour vers la page d'où l'on vient (Caisse ou Historique), sinon l'historique
    private back = getBackLink("/cash/sessions", "Retour à l'historique");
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

    // Argent dans le tiroir : le compté s'il existe, sinon le fond et les mouvements, jamais moins que rien
    inDrawer = computed(() => {
        const cash = this.data();
        if (!cash) return 0;
        if (cash.status === "CLOSED") return Math.max(0, cash.actual_amount ?? 0);
        const s = this.summary();
        const total =
            (cash.opening_amount ?? 0) +
            s.sales +
            s.deposits -
            s.expenses -
            s.refunds -
            s.withdrawals;
        return Math.max(0, total);
    });

    // L'admin prend l'argent dans la caisse du jour d'une autre personne (sa propre caisse : page Caisse)
    canTake = computed(() => {
        const cash = this.data();
        return (
            !!cash &&
            this.auth.isAdmin() &&
            this.online() &&
            cash.status !== "UNCOUNTED" &&
            cash.opened_by !== this.auth.user()?.id &&
            cash.session_date === formatDate(new Date(), "yyyy-MM-dd", this.locale) &&
            this.inDrawer() > 0
        );
    });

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

    errorMessage = computed(() =>
        this.notFound() ? "Cette caisse est introuvable." : "Impossible de charger cette caisse.",
    );

    firstName(name: string) {
        return name.trim().split(/\s+/)[0];
    }
}
