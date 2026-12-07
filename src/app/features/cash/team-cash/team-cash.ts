import { Component, computed, inject, input, output } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { AuthService } from "../../../core/auth/auth.service";
import { DayCashSession } from "../../../core/cash/cash.model";
import { CashSessionService } from "../../../core/cash/cash-session.service";
import { Icon } from "../../../shared/icon/icon";
import { MoneyToggle } from "../../../shared/money/money-toggle";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { MovementTarget } from "../cash-movement-dialog/cash-movement-dialog";

// Pour l'admin : la caisse de chaque personne aujourd'hui, et l'argent à prendre caisse par caisse.
// Une boutique où le propriétaire est seul ne voit pas ce panneau.
@Component({
    selector: "app-team-cash",
    imports: [RouterLink, Icon, MoneyToggle, FcfaPipe],
    templateUrl: "./team-cash.html",
    styleUrl: "./team-cash.css",
})
export class TeamCash {
    private cashService = inject(CashSessionService);
    private auth = inject(AuthService);

    // Hors ligne, on ne prend pas d'argent
    online = input(true);
    take = output<MovementTarget>();

    protected backState = { backTo: "/cash", backLabel: "Retour à la caisse" };
    private fcfa = new FcfaPipe();

    // Hors ligne, pas de requête : le panneau attend le retour d'internet
    day = rxResource({
        params: () => (this.online() ? true : undefined),
        stream: () => this.cashService.getDay(),
    });

    sessions = computed(() => (this.day.hasValue() ? this.day.value().sessions : []));
    me = computed(() => this.auth.user()?.id);
    // Une autre personne a une caisse aujourd'hui
    visible = computed(() => this.sessions().some((session) => session.openedBy !== this.me()));
    total = computed(() => this.sessions().reduce((sum, session) => sum + this.inDrawer(session), 0));

    // Ce qui est dans le tiroir : le compté s'il existe, sinon l'attendu, jamais moins que rien
    inDrawer(session: DayCashSession) {
        return Math.max(0, session.actualAmount ?? session.expected);
    }

    // Seules les exceptions ont une pastille, comme dans l'historique
    state(session: DayCashSession) {
        if (session.status === "OPEN") return { tone: "primary", label: "En cours" };
        const gap = session.difference ?? 0;
        if (gap === 0) return { tone: "success", label: "" };
        return { tone: gap < 0 ? "danger" : "warning", label: `Écart de ${this.fcfa.transform(gap, true)}` };
    }

    name(session: DayCashSession) {
        return session.openedBy === this.me() ? "Ma caisse" : (session.openedByName ?? "Caisse");
    }

    reload() {
        this.day.reload();
    }
}
