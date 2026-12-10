import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, computed, inject, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";

import { getBackLink } from "../../../../core/back-link";
import { PageHeader } from "../../../../layout/page-header/page-header";
import { ActionItem, ActionMenu } from "../../../../shared/action-menu/action-menu";
import { copyText } from "../../../../shared/copy-text";
import { Icon } from "../../../../shared/icon/icon";
import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../../../shared/pipes/shop-date.pipe";
import { ToastService } from "../../../../shared/toast/toast.service";
import { StatCard } from "../../../dashboard/stat-card/stat-card";
import { PasswordConfirm } from "../../password-confirm/password-confirm";
import { PayoutAction, PayoutDialog } from "../payout-dialog/payout-dialog";
import { RateDialog } from "../rate-dialog/rate-dialog";
import { ReferralAdminService } from "../referral-admin.service";
import {
    EARNING_STATES,
    PAYOUT_METHOD_LABELS,
    Payout,
    SHOP_STATES,
    fullName,
} from "../referral.model";
import { PAYOUT_DELAY_DAYS, businessDaysSince, initials, referrerState } from "../referrer-state";
import { SecureConfirm } from "../secure-confirm/secure-confirm";
import { historyLabel } from "./history-label";

type Tab = "boutiques" | "gains" | "retraits" | "compte";
const TABS: Tab[] = ["boutiques", "gains", "retraits", "compte"];

// Fiche d'un partenaire, comme un compte Stripe Connect : son identité et son code en haut,
// le retrait à traiter s'il y en a un, trois chiffres, puis le détail en onglets.
@Component({
    selector: "app-referrer-page",
    imports: [
        FormsModule,
        RouterLink,
        PageHeader,
        ActionMenu,
        Icon,
        FcfaPipe,
        ShopDatePipe,
        StatCard,
        PasswordConfirm,
        PayoutDialog,
        RateDialog,
        SecureConfirm,
    ],
    templateUrl: "./referrer-page.html",
    styleUrls: ["../../../../shared/dialog/dialog.css", "./referrer-page.css"],
})
export class ReferrerPage {
    protected back = getBackLink("/owner/referrers", "Retour aux partenaires");
    private referral = inject(ReferralAdminService);
    private toast = inject(ToastService);
    private router = inject(Router);
    private route = inject(ActivatedRoute);
    private id = Number(this.route.snapshot.paramMap.get("id"));

    private payoutDialog = viewChild.required(PayoutDialog);
    private rateDialog = viewChild.required(RateDialog);
    private confirm = viewChild.required(SecureConfirm);
    private suspendDialog = viewChild.required<ElementRef<HTMLDialogElement>>("suspendDialog");
    private purgeDialog = viewChild.required<ElementRef<HTMLDialogElement>>("purgeDialog");
    private suspendPassword = viewChild.required(PasswordConfirm);

    detail = rxResource({ stream: () => this.referral.getReferrer(this.id) });
    payoutSettings = rxResource({ stream: () => this.referral.getPayoutSettings() });

    protected fullName = fullName;
    protected initials = initials;
    protected methodLabels = PAYOUT_METHOD_LABELS;
    protected shopStates = SHOP_STATES;
    protected earningStates = EARNING_STATES;
    protected historyLabel = historyLabel;

    busy = signal(false);
    copied = signal<"code" | "link" | null>(null);

    // --- onglets, gardés dans l'adresse (?onglet=gains)

    tab = signal<Tab>(this.initialTab());

    private initialTab(): Tab {
        const wanted = this.route.snapshot.queryParamMap.get("onglet") as Tab;
        return TABS.includes(wanted) ? wanted : "boutiques";
    }

    setTab(tab: Tab) {
        this.tab.set(tab);
        void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { onglet: tab === "boutiques" ? null : tab },
            replaceUrl: true,
        });
    }

    // --- chiffres

    state = computed(() =>
        this.detail.hasValue() ? referrerState(this.detail.value().referrer) : null,
    );

    // Tout ce qu'il a gagné, versé ou non (les gains annulés ne comptent pas)
    totalEarned = computed(() => {
        if (!this.detail.hasValue()) return 0;
        const b = this.detail.value().balance;
        return b.pending + b.available + b.requested + b.paid;
    });

    // Ce qui reste au propriétaire sur les paiements de ses boutiques
    netForOwner = computed(() =>
        this.detail.hasValue() ? this.detail.value().stats.paid - this.totalEarned() : 0,
    );

    shopsHint = computed(() => {
        if (!this.detail.hasValue()) return "";
        const s = this.detail.value().stats;
        if (s.shops === 0) return "Aucune pour le moment";
        const parts = [`${s.shopsPaid} payante${s.shopsPaid > 1 ? "s" : ""}`];
        if (s.shopsTrial) parts.push(`${s.shopsTrial} en essai`);
        if (s.shopsLate) parts.push(`${s.shopsLate} en retard`);
        return parts.join(" · ");
    });

    // Répartition de ses gains en barre : versé, demandé, disponible, en attente
    split = computed(() => {
        if (!this.detail.hasValue()) return [];
        const b = this.detail.value().balance;
        const parts = [
            { label: "Versé", amount: b.paid, tone: "success" },
            { label: "Demandé", amount: b.requested, tone: "violet" },
            { label: "Disponible", amount: Math.max(0, b.available), tone: "primary" },
            { label: "En attente", amount: b.pending, tone: "warning" },
        ];
        const total = parts.reduce((sum, part) => sum + part.amount, 0);

        return total > 0
            ? parts.map((part) => ({ ...part, share: (part.amount / total) * 100 }))
            : [];
    });

    // Les gains sont nombreux : les 10 derniers, le reste sur demande
    showAllEarnings = signal(false);
    earnings = computed(() => {
        const all = this.detail.hasValue() ? this.detail.value().earnings : [];
        return this.showAllEarnings() ? all : all.slice(0, 10);
    });

    // La demande en cours, mise en avant en haut de la fiche
    openPayout = computed(() => {
        if (!this.detail.hasValue()) return null;
        return (
            this.detail
                .value()
                .payouts.find((p) => p.status === "REQUESTED" || p.status === "SENDING") ?? null
        );
    });

    connected = computed(
        () => this.payoutSettings.hasValue() && !!this.payoutSettings.value().provider,
    );

    late(payout: Payout) {
        return (
            payout.status === "REQUESTED" &&
            businessDaysSince(payout.requestedAt) > PAYOUT_DELAY_DAYS
        );
    }

    // Un nouveau numéro de retrait bloque les retraits 48 heures
    payoutLockedUntil = computed(() => {
        if (!this.detail.hasValue()) return null;
        const changed = this.detail.value().referrer.payoutPhoneChangedAt;
        if (!changed) return null;
        const until = new Date(new Date(changed).getTime() + 48 * 3600 * 1000);
        return until > new Date() ? until : null;
    });

    // Inscrit seul sur le site, ou créé par le propriétaire
    selfSignedUp = computed(
        () =>
            this.detail.hasValue() &&
            this.detail.value().history.some((event) => event.action === "REFERRER_SIGNED_UP"),
    );

    // --- menu de la fiche

    menuItems = computed<ActionItem[]>(() => {
        if (!this.detail.hasValue()) return [];
        const r = this.detail.value().referrer;

        return [
            {
                id: "invite",
                label: r.hasPassword ? "Envoyer un lien de mot de passe" : "Renvoyer l'invitation",
                icon: "mail",
            },
            { id: "rate", label: "Changer le taux", icon: "tag" },
            r.status === "SUSPENDED"
                ? { id: "reactivate", label: "Réactiver", icon: "undo", separated: true }
                : { id: "suspend", label: "Suspendre", icon: "ban", danger: true, separated: true },
            { id: "purge", label: "Effacer définitivement", icon: "trash", danger: true },
        ];
    });

    onMenu(action: string) {
        if (action === "invite") this.resendInvite();
        else if (action === "rate") this.changeRate();
        else if (action === "suspend") this.openSuspend();
        else if (action === "reactivate") this.reactivate();
        else if (action === "purge") this.askPurge();
    }

    async copy(what: "code" | "link") {
        if (!this.detail.hasValue()) return;
        const value =
            what === "code" ? this.detail.value().referrer.code : this.detail.value().link;
        if (await copyText(value)) {
            this.copied.set(what);
            this.toast.show(what === "code" ? "Code copié" : "Lien d'inscription copié");
        }
    }

    resendInvite() {
        this.busy.set(true);
        this.referral.resendInvite(this.id).subscribe({
            next: (res) => {
                this.busy.set(false);
                this.toast.show(res.message);
            },
            error: (err: HttpErrorResponse) => {
                this.busy.set(false);
                this.toast.show(err.error?.message ?? "Impossible d'envoyer le lien.");
            },
        });
    }

    async changeRate() {
        if (!this.detail.hasValue()) return;
        const r = this.detail.value().referrer;

        const saved = await this.rateDialog().open({
            title: "Changer le taux",
            text: "Le nouveau taux compte pour les prochains paiements seulement. Prévenez le partenaire 30 jours avant une baisse.",
            rate: r.commissionRate,
            save: (rate, password) => this.referral.setRate(this.id, rate, password),
        });
        if (!saved) return;

        this.toast.show(`Taux : ${saved.commissionRate} % sur les prochains paiements`);
        this.detail.reload();
    }

    // --- suspension

    fraud = signal(false);
    reason = signal("");
    suspendPasswordValue = signal("");
    suspendError = signal<string | null>(null);

    openSuspend() {
        this.fraud.set(false);
        this.reason.set("");
        this.suspendError.set(null);
        this.suspendPassword().reset();
        this.suspendDialog().nativeElement.showModal();
    }

    closeSuspend() {
        if (!this.busy()) this.suspendDialog().nativeElement.close();
    }

    suspend() {
        const reason = this.reason().trim();
        if (this.fraud() && !reason) {
            this.suspendError.set("Indiquez le motif : il est gardé dans le journal.");
            return;
        }
        if (!this.suspendPasswordValue()) {
            this.suspendError.set("Entrez votre mot de passe.");
            return;
        }

        this.busy.set(true);
        this.suspendError.set(null);

        this.referral
            .setStatus(
                this.id,
                "SUSPENDED",
                this.suspendPasswordValue(),
                this.fraud(),
                reason || null,
            )
            .subscribe({
                next: (res) => {
                    this.busy.set(false);
                    this.suspendDialog().nativeElement.close();
                    this.toast.show(
                        res.cancelledAmount > 0
                            ? `Suspendu, ${res.cancelledAmount.toLocaleString("fr-FR")} F de gains annulés`
                            : "Partenaire suspendu",
                    );
                    this.detail.reload();
                    this.referral.refreshOpenPayouts();
                },
                error: (err: HttpErrorResponse) => {
                    this.busy.set(false);
                    this.suspendError.set(err.error?.message ?? "Impossible de suspendre.");
                },
            });
    }

    async reactivate() {
        if (!this.detail.hasValue()) return;

        const done = await this.confirm().ask({
            title: `Réactiver ${fullName(this.detail.value().referrer)} ?`,
            text: "Son code remarche à l'inscription et il touche de nouveau sa part des prochains paiements.",
            confirmLabel: "Réactiver",
            run: (password) => this.referral.setStatus(this.id, "ACTIVE", password),
        });
        if (!done) return;

        this.toast.show("Partenaire réactivé");
        this.detail.reload();
    }

    // --- effacement définitif : deux étapes de vérification, puis le mot de passe

    purgeStep = signal(1);

    askPurge() {
        this.purgeStep.set(1);
        this.purgeDialog().nativeElement.showModal();
    }

    closePurge() {
        this.purgeDialog().nativeElement.close();
    }

    async nextPurgeStep() {
        if (this.purgeStep() < 2) {
            this.purgeStep.update((step) => step + 1);
            return;
        }

        this.purgeDialog().nativeElement.close();
        const r = this.detail.value()!.referrer;

        const done = await this.confirm().ask({
            title: "Dernière confirmation",
            text: `Rien ne pourra être récupéré. Effacer ${fullName(r)} maintenant ?`,
            confirmLabel: "Effacer pour toujours",
            danger: true,
            run: (password) => this.referral.purgeReferrer(this.id, password),
        });
        if (!done) return;

        this.toast.show("Partenaire effacé définitivement");
        void this.router.navigate(["/owner/referrers"]);
    }

    // --- retraits

    actOnPayout(payout: Payout, action: string) {
        const r = this.detail.value()!.referrer;
        this.payoutDialog().open(
            {
                ...payout,
                referrer: { id: r.id, code: r.code, firstName: r.firstName, lastName: r.lastName },
            },
            action as PayoutAction,
        );
    }

    payoutMenu(): ActionItem[] {
        const items: ActionItem[] = [];
        if (this.connected())
            items.push({ id: "paid", label: "Noter versé à la main", icon: "edit" });
        items.push({ id: "reject", label: "Refuser", icon: "ban", danger: true });
        return items;
    }

    onPayoutDone(payout: Payout) {
        const messages: Record<string, string> = {
            PAID: "Retrait versé",
            SENDING: "Envoi en cours, la confirmation arrive dans quelques minutes",
            REJECTED: "Retrait refusé",
            REQUESTED: "Envoi refusé, la raison est sous la demande",
        };
        this.toast.show(messages[payout.status]);
        this.detail.reload();
        this.payoutSettings.reload();
    }
}
