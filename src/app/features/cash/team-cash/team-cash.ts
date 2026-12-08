import { HttpErrorResponse } from "@angular/common/http";
import {
    Component,
    ElementRef,
    computed,
    inject,
    input,
    output,
    signal,
    viewChild,
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { AuthService } from "../../../core/auth/auth.service";
import { DayCashSession, LateCashSession } from "../../../core/cash/cash.model";
import { CashSessionService } from "../../../core/cash/cash-session.service";
import { Icon } from "../../../shared/icon/icon";
import { MoneyToggle } from "../../../shared/money/money-toggle";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";

// Une ligne de la liste : tout ce qu'il faut lire sans toucher
export interface TeamRow {
    key: string;
    name: string;
    // Fiche de la caisse ; null pour sa propre caisse encore ouverte (elle se suit sur cette page)
    link: number | null;
    amount: number;
    tone: "danger" | "warning" | "neutral" | "success";
    badge: string;
    // Deuxième ligne, seulement s'il y a quelque chose à lire : raison de l'écart ou retard
    detail: string;
    warn: boolean;
    // Plus petit = plus haut dans la liste
    rank: number;
}

function firstName(name: string) {
    return name.trim().split(/\s+/)[0];
}

// Pour l'admin : la caisse de chaque personne aujourd'hui, celles à regarder en premier.
// Une boutique où le propriétaire est seul ne voit pas ce panneau.
@Component({
    selector: "app-team-cash",
    imports: [RouterLink, Icon, MoneyToggle, FcfaPipe],
    templateUrl: "./team-cash.html",
    styleUrls: ["../../../shared/dialog/dialog.css", "./team-cash.css"],
})
export class TeamCash {
    private cashService = inject(CashSessionService);
    private auth = inject(AuthService);

    // Hors ligne, on ne ramasse pas d'argent
    online = input(true);
    // Fond des réglages laissé dans chaque caisse au ramassage (vide : tout est pris)
    drawerFloat = input<number | null | undefined>(null);
    // L'argent a été ramassé : la page recharge sa propre caisse
    collected = output();

    protected backState = { backTo: "/cash", backLabel: "Retour à la caisse" };
    private fcfa = new FcfaPipe();

    // Hors ligne, pas de requête : le panneau attend le retour d'internet
    day = rxResource({
        params: () => (this.online() ? true : undefined),
        stream: () => this.cashService.getDay(),
    });

    sessions = computed(() => (this.day.hasValue() ? this.day.value().sessions : []));
    me = computed(() => this.auth.user()?.id);
    // Sa propre caisse passée non comptée a déjà son rappel en haut de la page
    late = computed(() =>
        this.day.hasValue()
            ? (this.day.value().late ?? []).filter((late) => late.openedBy !== this.me())
            : [],
    );

    // Une autre personne a une caisse aujourd'hui, ou une caisse passée à compter
    visible = computed(
        () =>
            this.late().length > 0 ||
            this.sessions().some((session) => session.openedBy !== this.me()),
    );
    total = computed(() =>
        this.sessions().reduce((sum, session) => sum + this.inDrawer(session), 0),
    );

    // Ce que le propriétaire peut ramasser d'un coup : l'argent des caisses déjà comptées moins le fond
    // pour demain ; une caisse qui a déjà gardé son fond au comptage n'est pas ramassée
    countedSessions = computed(() =>
        this.sessions().filter(
            (session) =>
                session.status === "CLOSED" &&
                !session.keptForTomorrow &&
                this.toCollect(session) > 0,
        ),
    );
    countedTotal = computed(() =>
        this.countedSessions().reduce((sum, session) => sum + this.toCollect(session), 0),
    );

    // À regarder d'abord : pas comptée depuis des jours, écart sans raison, écart expliqué, pas encore comptée, juste
    rows = computed(() =>
        [
            ...this.late().map((late) => this.lateRow(late)),
            ...this.sessions().map((session) => this.row(session)),
        ].sort((a, b) => a.rank - b.rank),
    );

    // Ce qui est dans le tiroir : le compté s'il existe, sinon l'attendu, jamais moins que rien
    inDrawer(session: DayCashSession) {
        return Math.max(0, session.actualAmount ?? session.expected);
    }

    toCollect(session: DayCashSession) {
        const counted = this.inDrawer(session);
        return counted - Math.min(this.drawerFloat() ?? 0, counted);
    }

    // Le nom, le montant et un badge ; le détail (vendu, pris, attendu) reste dans la fiche
    private row(session: DayCashSession): TeamRow {
        const mine = session.openedBy === this.me();
        const base = {
            key: `day-${session.id}`,
            name: mine ? "Ma caisse" : (session.openedByName ?? "Caisse"),
            link: mine && session.status === "OPEN" ? null : session.id,
            amount: this.inDrawer(session),
            detail: "",
            warn: false,
        };

        if (session.status === "OPEN") {
            return { ...base, tone: "neutral", badge: "Pas encore comptée", rank: 3 };
        }

        const gap = session.difference ?? 0;

        if (gap === 0) {
            return { ...base, tone: "success", badge: "Juste", rank: 4 };
        }

        const reason = session.closingNote?.trim();

        return {
            ...base,
            tone: "warning",
            badge:
                gap < 0
                    ? `Manque ${this.fcfa.transform(-gap)}`
                    : `En trop ${this.fcfa.transform(gap)}`,
            detail: reason ? `Raison : ${reason}` : "Raison pas encore donnée",
            warn: !reason,
            rank: reason ? 2 : 1,
        };
    }

    // Une ligne par personne en retard, quel que soit le nombre de jours oubliés
    private lateRow(late: LateCashSession): TeamRow {
        const name = late.openedByName ?? "Caisse";
        const days = late.days ?? late.count;

        return {
            key: `late-${late.id}`,
            name,
            link: late.id,
            amount: Math.max(0, late.expected ?? 0),
            tone: "danger",
            badge: "Pas comptée",
            detail:
                days <= 1
                    ? `${firstName(name)} n'a pas compté depuis hier`
                    : `${firstName(name)} n'a pas compté depuis ${days} jours`,
            warn: true,
            rank: 0,
        };
    }

    reload() {
        this.day.reload();
    }

    // Confirmation avant de ramasser : l'argent change de main
    private confirm = viewChild<ElementRef<HTMLDialogElement>>("confirm");
    collecting = signal(false);
    collectError = signal<string | null>(null);

    askCollect() {
        this.collectError.set(null);
        this.confirm()?.nativeElement.showModal();
    }

    closeConfirm() {
        if (this.collecting()) return;
        this.confirm()?.nativeElement.close();
    }

    // Échap ferme un <dialog> sans passer par closeConfirm()
    onCancel(event: Event) {
        if (this.collecting()) event.preventDefault();
    }

    onBackdropClick(event: MouseEvent) {
        if (event.target === this.confirm()?.nativeElement) this.closeConfirm();
    }

    collect() {
        if (this.collecting()) return;

        this.collecting.set(true);
        this.collectError.set(null);

        this.cashService.collect().subscribe({
            next: () => {
                this.collecting.set(false);
                this.confirm()?.nativeElement.close();
                this.reload();
                this.collected.emit();
            },
            error: (err: HttpErrorResponse) => {
                this.collecting.set(false);
                this.collectError.set(err.error?.message ?? "Impossible de ramasser l'argent.");
            },
        });
    }
}
