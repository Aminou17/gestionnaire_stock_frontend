import { Component, computed, inject, viewChild } from "@angular/core";
import { rxResource, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";
import { map } from "rxjs";

import { PageHeader } from "../../../../layout/page-header/page-header";
import { Icon } from "../../../../shared/icon/icon";
import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { ToastService } from "../../../../shared/toast/toast.service";
import { StatCard } from "../../../dashboard/stat-card/stat-card";
import { NewReferrerDialog } from "../new-referrer-dialog/new-referrer-dialog";
import { PayoutList } from "../payout-list/payout-list";
import { ReferralSettings } from "../referral-settings/referral-settings";
import { ReferralAdminService } from "../referral-admin.service";
import { CreatedReferrer } from "../referral.model";
import { ReferrerList } from "../referrer-list/referrer-list";

type Tab = "partenaires" | "retraits" | "reglages";
const TABS: Tab[] = ["partenaires", "retraits", "reglages"];

// Programme de partenaires, comme Stripe Connect : ce qu'on doit en haut, puis trois onglets
// (les partenaires, les retraits à verser, les réglages). L'onglet est gardé dans l'adresse.
@Component({
    selector: "app-referrers",
    imports: [
        PageHeader,
        Icon,
        FcfaPipe,
        StatCard,
        NewReferrerDialog,
        ReferrerList,
        PayoutList,
        ReferralSettings,
    ],
    templateUrl: "./referrers.html",
    styleUrl: "./referrers.css",
})
export class Referrers {
    private referral = inject(ReferralAdminService);
    private toast = inject(ToastService);
    private router = inject(Router);
    private route = inject(ActivatedRoute);

    private newDialog = viewChild.required(NewReferrerDialog);

    referrers = rxResource({ stream: () => this.referral.getReferrers() });
    payouts = rxResource({ stream: () => this.referral.getPayouts() });
    payoutSettings = rxResource({ stream: () => this.referral.getPayoutSettings() });

    // Suit l'adresse : la carte « À verser » mène à l'onglet Retraits sans recharger la page
    tab = toSignal(
        this.route.queryParamMap.pipe(
            map((params) => {
                const wanted = params.get("onglet") as Tab;
                return TABS.includes(wanted) ? wanted : "partenaires";
            }),
        ),
        { initialValue: "partenaires" as Tab },
    );

    private rows = computed(() => (this.referrers.hasValue() ? this.referrers.value() : []));
    private allPayouts = computed(() => (this.payouts.hasValue() ? this.payouts.value() : []));

    // En cours : à verser, ou partie chez le prestataire de paiement
    openPayouts = computed(() =>
        this.allPayouts().filter((p) => p.status === "REQUESTED" || p.status === "SENDING"),
    );

    toPay = computed(() => this.openPayouts().reduce((sum, p) => sum + p.amount, 0));

    // Gagné mais pas encore demandé : disponible (une reprise peut le rendre négatif) et en attente
    owed = computed(() =>
        this.rows().reduce(
            (sum, row) => sum + Math.max(0, row.balance.available) + row.balance.pending,
            0,
        ),
    );

    paid = computed(() => this.rows().reduce((sum, row) => sum + row.balance.paid, 0));

    toPayHint = computed(() => {
        const count = this.openPayouts().length;
        if (count === 0) return "Aucune demande en attente";
        return `${count} demande${count > 1 ? "s" : ""} · à verser sous 3 jours ouvrés`;
    });

    setTab(tab: Tab) {
        void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { onglet: tab === "partenaires" ? null : tab },
            replaceUrl: true,
        });
    }

    openNew() {
        this.newDialog().open();
    }

    onCreated(created: CreatedReferrer) {
        this.referrers.reload();
        this.toast.show(`Partenaire créé : ${created.referrer.code}`);
    }

    // Un retrait a bougé : les soldes, la liste et le solde du prestataire changent ensemble
    onPayoutsChanged() {
        this.payouts.reload();
        this.referrers.reload();
        this.payoutSettings.reload();
    }
}
