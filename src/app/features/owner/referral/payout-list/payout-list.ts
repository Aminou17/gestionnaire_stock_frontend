import { Component, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { RouterLink } from "@angular/router";

import { ActionItem, ActionMenu } from "../../../../shared/action-menu/action-menu";
import { EmptyState } from "../../../../shared/empty-state/empty-state";
import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../../../shared/pipes/shop-date.pipe";
import { ToastService } from "../../../../shared/toast/toast.service";
import { PayoutAction, PayoutDialog } from "../payout-dialog/payout-dialog";
import { PAYOUT_METHOD_LABELS, Payout, PayoutSettings, fullName } from "../referral.model";
import { PAYOUT_DELAY_DAYS, businessDaysSince, initials } from "../referrer-state";

type View = "open" | "history";

// Onglet Retraits : les demandes à verser d'abord, l'historique à côté.
// Une demande qui attend depuis plus de 3 jours ouvrés est signalée en orange.
@Component({
    selector: "app-payout-list",
    imports: [RouterLink, ActionMenu, EmptyState, FcfaPipe, ShopDatePipe, PayoutDialog],
    templateUrl: "./payout-list.html",
    styleUrl: "./payout-list.css",
})
export class PayoutList {
    private toast = inject(ToastService);
    private dialog = viewChild.required(PayoutDialog);

    payouts = input.required<Payout[]>();
    settings = input<PayoutSettings | null>(null);
    loading = input(false);
    failed = input(false);

    retry = output<void>();
    changed = output<void>();
    openSettings = output<void>();

    view = signal<View>("open");

    protected methodLabels = PAYOUT_METHOD_LABELS;
    protected fullName = fullName;
    protected initials = initials;

    open = computed(() =>
        this.payouts().filter((p) => p.status === "REQUESTED" || p.status === "SENDING"),
    );
    history = computed(() =>
        this.payouts().filter((p) => p.status === "PAID" || p.status === "REJECTED"),
    );

    // Le prestataire de paiement sait envoyer : le bouton principal devient « Envoyer »
    connected = computed(() => !!this.settings()?.provider);

    late(payout: Payout) {
        return (
            payout.status === "REQUESTED" &&
            businessDaysSince(payout.requestedAt) > PAYOUT_DELAY_DAYS
        );
    }

    // Le bouton principal fait l'action courante ; le reste passe dans le menu
    menu(): ActionItem[] {
        const items: ActionItem[] = [];
        if (this.connected())
            items.push({ id: "paid", label: "Noter versé à la main", icon: "edit" });
        items.push({ id: "reject", label: "Refuser", icon: "ban", danger: true });
        return items;
    }

    act(payout: Payout, action: string) {
        this.dialog().open(payout, action as PayoutAction);
    }

    onDone(payout: Payout) {
        const messages: Record<string, string> = {
            PAID: "Retrait versé",
            SENDING: "Envoi en cours, la confirmation arrive dans quelques minutes",
            REJECTED: "Retrait refusé",
            REQUESTED: "Envoi refusé, la raison est sous la demande",
        };
        this.toast.show(messages[payout.status]);
        this.changed.emit();
    }
}
