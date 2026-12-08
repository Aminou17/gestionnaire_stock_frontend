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
import { MoneyToggle } from "../../../shared/money/money-toggle";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";

// Une ligne de la liste : tout ce qu'il faut lire sans toucher
export interface TeamRow {
    key: string;
    name: string;
    initials: string;
    // Fiche de la caisse ; null pour sa propre caisse encore ouverte (elle se suit sur cette page)
    link: number | null;
    amount: number;
    tone: "danger" | "warning" | "neutral" | "success";
    // Sous le nom, dans la couleur de l'état : « Juste », « Manque 2 000 F », « Pas comptée depuis hier »
    status: string;
    // Troisième ligne, seulement pour un écart : sa raison, ou qu'elle manque
    detail: string;
    warn: boolean;
    // Plus petit = plus haut dans la liste
    rank: number;
}

// Deux lettres dans le rond de la ligne : « Hortense Moukokoo » donne « HM »
function initials(name: string) {
    const words = name.trim().split(/\s+/).filter(Boolean);
    const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] ?? "?").slice(0, 2);
    return letters.toUpperCase();
}

// Pour l'admin : la caisse de chaque personne aujourd'hui, celles à regarder en premier.
// Une boutique où le propriétaire est seul ne voit pas ce panneau.
@Component({
    selector: "app-team-cash",
    imports: [RouterLink, MoneyToggle, FcfaPipe],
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
    visible = computed(() => this.late().length > 0 || this.others().length > 0);
    // Total de la liste, à côté du titre ; une seule ligne n'en a pas besoin
    total = computed(() => this.rows().reduce((sum, row) => sum + row.amount, 0));
    showTotal = computed(() => this.rows().length > 1 && this.total() > 0);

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

    // Sa propre caisse est déjà dans la grande carte du haut : la liste ne montre que les autres
    private others = computed(() => this.sessions().filter((session) => session.openedBy !== this.me()));
    // À regarder d'abord : pas comptée depuis des jours, écart sans raison, écart expliqué, pas encore comptée, juste.
    // Une seule ligne par personne : un retard sur quelqu'un qui a aussi une caisse aujourd'hui
    // s'écrit sur la ligne du jour (la compter règle aussi les jours oubliés)
    rows = computed(() => {
        const today = this.others();
        const lateByPerson = new Map(this.late().map((late) => [late.openedBy, late]));

        return [
            ...this.late()
                .filter((late) => !today.some((session) => session.openedBy === late.openedBy))
                .map((late) => this.lateRow(late)),
            ...today.map((session) => this.row(session, lateByPerson.get(session.openedBy))),
        ].sort((a, b) => a.rank - b.rank);
    });

    // Des caisses sont comptées mais aucune n'a plus que le fond : « Ramasser » reste visible, grisé
    nothingToCollect = computed(() => {
        if (this.countedTotal() > 0) return null;
        const counted = this.sessions().filter(
            (session) => session.status === "CLOSED" && (session.actualAmount ?? 0) > 0,
        );
        if (counted.length === 0) return null;
        if (counted.every((session) => session.keptForTomorrow)) {
            return "L'argent compté a déjà été remis au propriétaire.";
        }
        const float = this.drawerFloat();
        return float
            ? `Rien à ramasser : chaque caisse comptée a moins que le fond de ${this.fcfa.transform(float)}.`
            : null;
    });

    // Ce qui est dans le tiroir : le compté s'il existe, sinon l'attendu, jamais moins que rien
    inDrawer(session: DayCashSession) {
        return Math.max(0, session.actualAmount ?? session.expected);
    }

    toCollect(session: DayCashSession) {
        const counted = this.inDrawer(session);
        return counted - Math.min(this.drawerFloat() ?? 0, counted);
    }

    // Le nom, le montant et un badge ; le détail (vendu, pris, attendu) reste dans la fiche
    private row(session: DayCashSession, late?: LateCashSession): TeamRow {
        const name = session.openedByName ?? "Caisse";
        const base = {
            key: `day-${session.id}`,
            name,
            initials: initials(name),
            link: session.id,
            amount: this.inDrawer(session),
            detail: "",
            warn: false,
        };

        if (session.status === "OPEN" && late) {
            return {
                ...base,
                tone: "danger",
                status: this.lateText(late),
                rank: 0,
            };
        }

        if (session.status === "OPEN") {
            return { ...base, tone: "neutral", status: "Pas encore comptée", rank: 3 };
        }

        const gap = session.difference ?? 0;

        if (gap === 0) {
            return { ...base, tone: "success", status: "Juste", rank: 4 };
        }

        const reason = session.closingNote?.trim();

        return {
            ...base,
            tone: "warning",
            status:
                gap < 0
                    ? `Manque ${this.fcfa.transform(-gap)}`
                    : `En trop ${this.fcfa.transform(gap)}`,
            detail: reason ? `« ${reason} »` : "Raison pas encore donnée",
            warn: !reason,
            rank: reason ? 2 : 1,
        };
    }

    // Une ligne par personne en retard, quel que soit le nombre de jours oubliés
    private lateRow(late: LateCashSession): TeamRow {
        const name = late.openedByName ?? "Caisse";

        return {
            key: `late-${late.id}`,
            name,
            initials: initials(name),
            link: late.id,
            amount: Math.max(0, late.expected ?? 0),
            tone: "danger",
            status: this.lateText(late),
            detail: "",
            warn: false,
            rank: 0,
        };
    }

    private lateText(late: LateCashSession) {
        const days = late.days ?? late.count;
        return days <= 1 ? "Pas comptée depuis hier" : `Pas comptée depuis ${days} jours`;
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
