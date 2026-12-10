import { Component, computed, input, output, signal } from "@angular/core";
import { RouterLink } from "@angular/router";

import { EmptyState } from "../../../../shared/empty-state/empty-state";
import { Icon } from "../../../../shared/icon/icon";
import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { ReferrerRow, fullName } from "../referral.model";
import { Tone, initials, referrerState } from "../referrer-state";

type View = "all" | "active" | "requested" | "invited" | "suspended";

const VIEWS: { id: Exclude<View, "all">; label: string; tone: Tone }[] = [
    { id: "requested", label: "Retrait demandé", tone: "primary" },
    { id: "active", label: "Actifs", tone: "success" },
    { id: "invited", label: "Invitation en attente", tone: "warning" },
    { id: "suspended", label: "Suspendus", tone: "neutral" },
];

const inView = (row: ReferrerRow, view: View) => {
    switch (view) {
        case "requested":
            return row.balance.requested > 0;
        case "active":
            return row.status === "ACTIVE" && row.hasPassword;
        case "invited":
            return row.status === "ACTIVE" && !row.hasPassword;
        case "suspended":
            return row.status === "SUSPENDED";
        default:
            return true;
    }
};

// Accents retirés pour chercher « kabore » comme « Kaboré »
const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Onglet Partenaires : recherche, puces d'état et une ligne par partenaire
@Component({
    selector: "app-referrer-list",
    imports: [RouterLink, EmptyState, Icon, FcfaPipe],
    templateUrl: "./referrer-list.html",
    styleUrl: "./referrer-list.css",
})
export class ReferrerList {
    rows = input.required<ReferrerRow[]>();
    loading = input(false);
    failed = input(false);

    retry = output<void>();
    create = output<void>();

    search = signal("");
    view = signal<View>("all");

    protected fullName = fullName;
    protected initials = initials;
    protected state = referrerState;

    views = computed(() =>
        VIEWS.map((item) => ({
            ...item,
            count: this.rows().filter((row) => inView(row, item.id)).length,
        })).filter((item) => item.count > 0 || item.id === this.view()),
    );

    list = computed(() => {
        const words = plain(this.search().trim());

        return this.rows().filter((row) => {
            if (!inView(row, this.view())) return false;
            if (!words) return true;

            const text = plain(`${row.firstName} ${row.lastName} ${row.code} ${row.email}`);
            return text.includes(words);
        });
    });

    setView(value: string) {
        this.view.set(value as View);
    }
}
