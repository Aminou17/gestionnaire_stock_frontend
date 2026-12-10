import { Component, LOCALE_ID, computed, inject, input, output } from "@angular/core";

import { EmptyState } from "../../../../shared/empty-state/empty-state";
import { Icon } from "../../../../shared/icon/icon";
import type { IconName } from "../../../../shared/icon/icons";
import { getDayLabel } from "../../../../shared/day-label";
import { ShopDatePipe } from "../../../../shared/pipes/shop-date.pipe";
import { EventTone } from "../security-events";

// Une ligne affichable, quelle que soit la liste d'origine
export interface SecurityRow {
    id: string | number;
    label: string;
    tone: EventTone;
    icon: IconName;
    account: string | null;
    shop: string | null;
    ip: string | null;
    device: string | null;
    // Date ISO : celle de l'événement, ou la fin du blocage d'un compte
    when: string;
    // Précision courte : page tentée, adresse suspecte, fin du blocage
    note?: string | null;
    // Compte bloqué : identifiant à débloquer
    unlockId?: number;
    // Événement d'origine, rendu à la page quand la ligne est touchée
    raw?: unknown;
}

// Tableau sur ordinateur, cartes par jour sur téléphone : les mêmes lignes, deux mises en page
@Component({
    selector: "app-security-table",
    imports: [ShopDatePipe, Icon, EmptyState],
    templateUrl: "./security-table.html",
    styleUrls: ["../security-shared.css", "./security-table.css"],
})
export class SecurityTable {
    private locale = inject(LOCALE_ID);

    rows = input.required<SecurityRow[]>();
    grouped = input(true);
    loading = input(false);
    error = input<string | null>(null);
    emptyTitle = input("Rien à signaler");
    emptyText = input<string>();
    // Compte en cours de déblocage : son bouton attend la réponse
    unlocking = input<number | null>(null);

    retry = output<void>();
    picked = output<SecurityRow>();
    ipPicked = output<string>();
    unlock = output<SecurityRow>();

    skeletons = [1, 2, 3, 4, 5, 6];

    // Un groupe par jour ; sans regroupement, un seul groupe sans titre
    groups = computed(() => {
        const rows = this.rows();
        if (!this.grouped()) return [{ key: "all", label: null as string | null, rows }];

        const groups: { key: string; label: string | null; rows: SecurityRow[] }[] = [];
        for (const row of rows) {
            const date = new Date(row.when);
            const key = date.toDateString();
            let group = groups.at(-1);
            if (group?.key !== key) {
                group = { key, label: getDayLabel(date, this.locale), rows: [] };
                groups.push(group);
            }
            group.rows.push(row);
        }
        return groups;
    });

    open(row: SecurityRow) {
        if (row.raw) this.picked.emit(row);
    }

    // Toucher une adresse IP filtre le journal sur elle, sans ouvrir la ligne
    pickIp(event: Event, ip: string) {
        event.stopPropagation();
        this.ipPicked.emit(ip);
    }

    askUnlock(event: Event, row: SecurityRow) {
        event.stopPropagation();
        this.unlock.emit(row);
    }

    // Ligne de détails du téléphone : boutique, adresse IP et appareil réunis
    meta(row: SecurityRow) {
        return [row.shop, row.ip, row.device].filter(Boolean).join(" · ");
    }
}
