import { Component, computed, inject, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";

import { PageHeader } from "../../../../layout/page-header/page-header";
import { EmptyState } from "../../../../shared/empty-state/empty-state";
import { Icon } from "../../../../shared/icon/icon";
import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { ToastService } from "../../../../shared/toast/toast.service";
import { NewReferrerDialog } from "../new-referrer-dialog/new-referrer-dialog";
import { PayoutDialog } from "../payout-dialog/payout-dialog";
import {
    CreatedReferrer,
    PAYOUT_METHOD_LABELS,
    Payout,
    ReferrerRow,
    fullName,
} from "../referral.model";
import { ReferralAdminService } from "../referral-admin.service";
import { ShopDatePipe } from "../../../../shared/pipes/shop-date.pipe";

type Tab = "referrers" | "payouts";

// Partenaires et retraits : qui amène des boutiques, combien on leur doit, ce qu'il reste à verser
@Component({
    selector: "app-referrers",
    imports: [
        ShopDatePipe,
        RouterLink,
        PageHeader,
        EmptyState,
        Icon,
        FcfaPipe,
        NewReferrerDialog,
        PayoutDialog,
    ],
    templateUrl: "./referrers.html",
    styleUrl: "./referrers.css",
})
export class Referrers {
    private referral = inject(ReferralAdminService);
    private toast = inject(ToastService);
    private router = inject(Router);

    private newDialog = viewChild.required(NewReferrerDialog);
    private payoutDialog = viewChild.required(PayoutDialog);

    referrers = rxResource({ stream: () => this.referral.getReferrers() });
    payouts = rxResource({ stream: () => this.referral.getPayouts() });

    tab = signal<Tab>(
        inject(ActivatedRoute).snapshot.queryParamMap.get("onglet") === "retraits"
            ? "payouts"
            : "referrers",
    );

    protected methodLabels = PAYOUT_METHOD_LABELS;
    protected fullName = fullName;

    private allPayouts = computed(() => (this.payouts.hasValue() ? this.payouts.value() : []));
    openPayouts = computed(() => this.allPayouts().filter((p) => p.status === "REQUESTED"));
    pastPayouts = computed(() => this.allPayouts().filter((p) => p.status !== "REQUESTED"));

    // Les trois montants qui comptent pour le propriétaire
    totals = computed(() => {
        const rows = this.referrers.hasValue() ? this.referrers.value() : [];
        const sum = (pick: (row: ReferrerRow) => number) =>
            rows.reduce((total, row) => total + pick(row), 0);

        return {
            requested: sum((row) => row.balance.requested),
            owed: sum((row) => Math.max(0, row.balance.available) + row.balance.pending),
            paid: sum((row) => row.balance.paid),
        };
    });

    setTab(tab: Tab) {
        this.tab.set(tab);
        this.router.navigate([], {
            queryParams: { onglet: tab === "payouts" ? "retraits" : null },
            replaceUrl: true,
        });
    }

    initials(row: { firstName: string; lastName: string }) {
        return ((row.firstName[0] ?? "") + (row.lastName[0] ?? "")).toUpperCase();
    }

    subtitle(row: ReferrerRow) {
        const shops = `${row.shopsCount} boutique${row.shopsCount > 1 ? "s" : ""}`;
        return `${row.code} · ${shops}`;
    }

    // Le seul repère dont on a besoin dans la liste : suspendu, ou jamais entré dans son espace
    badge(row: ReferrerRow) {
        if (row.status === "SUSPENDED") return { label: "Suspendu", tone: "neutral" };
        if (!row.hasPassword) return { label: "Lien non ouvert", tone: "warning" };
        if (row.balance.requested > 0) return { label: "Retrait demandé", tone: "primary" };
        return null;
    }

    openNew() {
        this.newDialog().open();
    }

    onCreated(created: CreatedReferrer) {
        this.referrers.reload();
        this.toast.show(`Partenaire créé : ${created.referrer.code}`);
    }

    pay(payout: Payout) {
        this.payoutDialog().open(payout, "paid");
    }

    refuse(payout: Payout) {
        this.payoutDialog().open(payout, "reject");
    }

    onPayoutDone(payout: Payout) {
        this.toast.show(payout.status === "PAID" ? "Retrait noté comme versé" : "Retrait refusé");
        this.payouts.reload();
        this.referrers.reload();
    }
}
