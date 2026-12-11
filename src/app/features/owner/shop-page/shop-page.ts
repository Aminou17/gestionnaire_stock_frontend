import { HttpErrorResponse } from "@angular/common/http";
import { NgClass } from "@angular/common";
import { Component, ElementRef, computed, inject, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { firstValueFrom, from } from "rxjs";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";

import { getRoleLabel } from "../../../core/auth/role-label";
import { PageHeader } from "../../../layout/page-header/page-header";
import { ActionItem, ActionMenu } from "../../../shared/action-menu/action-menu";
import { Icon } from "../../../shared/icon/icon";
import { ShopAccount } from "../owned-shop.model";
import { ShopHealthCard } from "../shop-health/shop-health";
import { ShopMessages } from "../shop-messages/shop-messages";
import { OwnerShopService } from "../owner-shop.service";
import { shopStateOf, stateText } from "../shop-state";
import { copyText } from "../../../shared/copy-text";
import { ToastService } from "../../../shared/toast/toast.service";
import { getBackLink } from "../../../core/back-link";
import { extendedDate } from "../extend-date";
import { PLANS, PlanKey, planOf } from "../../../core/pricing/pricing";
import { ShopPayments } from "../referral/shop-payments/shop-payments";
import { SecureConfirm } from "../referral/secure-confirm/secure-confirm";
import { PasswordConfirm } from "../password-confirm/password-confirm";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

@Component({
    selector: "app-shop-page",
    imports: [
        ShopDatePipe,
        NgClass,
        FormsModule,
        RouterLink,
        PageHeader,
        Icon,
        ActionMenu,
        ShopMessages,
        ShopHealthCard,
        ShopPayments,
        SecureConfirm,
        PasswordConfirm,
    ],
    templateUrl: "./shop-page.html",
    styleUrls: ["../../../shared/dialog/dialog.css", "./shop-page.css"],
})
export class ShopPage {
    protected back = getBackLink("/owner/shops", "Retour aux boutiques");
    private owner = inject(OwnerShopService);
    private router = inject(Router);
    private toast = inject(ToastService);
    private id = Number(inject(ActivatedRoute).snapshot.paramMap.get("id"));

    private suspendDialog = viewChild.required<ElementRef<HTMLDialogElement>>("suspendDialog");
    private deleteDialog = viewChild.required<ElementRef<HTMLDialogElement>>("deleteDialog");
    private purgeDialog = viewChild.required<ElementRef<HTMLDialogElement>>("purgeDialog");
    private passwordDialog = viewChild.required<ElementRef<HTMLDialogElement>>("passwordDialog");
    // Fenêtre qui redemande le mot de passe avant les actions sur l'accès d'une boutique
    private secure = viewChild.required(SecureConfirm);

    shop = rxResource({ stream: () => this.owner.getShop(this.id) });

    roleLabel = getRoleLabel;
    place = computed(() => {
        const detail = this.shop.hasValue() ? this.shop.value() : null;
        return [detail?.city, detail?.country].filter(Boolean).join(", ");
    });

    // Jours avant l'effacement définitif d'une boutique supprimée
    purgeLabel = computed(() => {
        const deletedAt = this.shop.hasValue() ? this.shop.value().deleted_at : null;
        if (!deletedAt) return "";
        const left = Math.ceil(
            (new Date(deletedAt).getTime() + 90 * 86_400_000 - Date.now()) / 86_400_000,
        );
        // Date passée : l'effacement attend la prochaine tâche de nettoyage du serveur
        if (left <= 0) return "Effacement en cours";
        return left > 1 ? `Effacée pour de bon dans ${left} jours` : "Effacée pour de bon demain";
    });

    // Le même état que dans la liste des boutiques
    status = computed(() => {
        if (!this.shop.hasValue()) return null;
        const state = shopStateOf(this.shop.value());
        return { label: stateText(state), tone: state.tone };
    });

    // Comptes actifs en ligne, comptes supprimés repliés en bas
    activeAccounts = computed(() =>
        this.shop.hasValue() ? this.shop.value().users.filter((u) => u.is_active) : [],
    );
    deletedAccounts = computed(() =>
        this.shop.hasValue() ? this.shop.value().users.filter((u) => !u.is_active) : [],
    );
    showDeleted = signal(false);

    accountItems: ActionItem[] = [
        { id: "link", label: "Envoyer un lien par e-mail", icon: "mail" },
        { id: "temp", label: "Mot de passe provisoire", icon: "key" },
    ];

    onAccountMenu(action: string, account: ShopAccount) {
        if (action === "link") this.sendLink(account);
        else if (action === "temp") this.askTempPassword(account);
    }

    initials(name: string) {
        const words = name.trim().split(/\s+/);
        return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? "")).toUpperCase();
    }

    menuItems = computed<ActionItem[]>(() => [
        this.shop.hasValue() && this.shop.value().status === "SUSPENDED"
            ? { id: "reactivate", label: "Réactiver", icon: "undo" }
            : { id: "suspend", label: "Suspendre", icon: "ban" },
        { id: "delete", label: "Supprimer", icon: "trash", danger: true, separated: true },
        { id: "purge", label: "Effacer définitivement", icon: "trash", danger: true },
    ]);

    onMenu(action: string) {
        if (action === "suspend") this.askSuspend();
        else if (action === "reactivate") this.setStatus("ACTIVE");
        else if (action === "delete") this.askDelete();
        else if (action === "purge") this.askPurge();
    }

    // Les réussites passent par un toast ; les erreurs restent affichées en haut de la page
    error = signal<string | null>(null);
    busy = signal(false);

    private fail(err: HttpErrorResponse, fallback: string) {
        this.busy.set(false);
        this.error.set(err.error?.message ?? fallback);
    }

    // Lien envoyé par e-mail à la personne
    sendLink(account: ShopAccount) {
        this.busy.set(true);
        this.error.set(null);

        this.owner.sendResetLink(this.id, account.id).subscribe({
            next: (res) => {
                this.busy.set(false);
                this.toast.show(res.message);
            },
            error: (err: HttpErrorResponse) => this.fail(err, "Impossible d'envoyer le lien."),
        });
    }

    // Mot de passe provisoire : confirmation, puis affichage unique
    tempAccount = signal<ShopAccount | null>(null);
    tempPassword = signal<string | null>(null);
    tempError = signal<string | null>(null);
    // Mot de passe du propriétaire, redemandé avant de créer celui de la personne
    ownerPassword = signal("");
    copied = signal(false);
    copyFailed = signal(false);

    credentials = computed(() => {
        const account = this.tempAccount();
        const password = this.tempPassword();
        if (!account || !password) return "";

        return [
            `Boutique : ${this.shop.hasValue() ? this.shop.value().name : ""}`,
            `Adresse : ${location.origin}/login`,
            `Email : ${account.email}`,
            `Mot de passe provisoire : ${password}`,
            "Vous devrez choisir votre propre mot de passe à la première connexion.",
        ].join("\n");
    });

    askTempPassword(account: ShopAccount) {
        this.tempAccount.set(account);
        this.tempPassword.set(null);
        this.tempError.set(null);
        this.copied.set(false);
        this.copyFailed.set(false);
        this.ownerPassword.set("");
        this.passwordDialog().nativeElement.showModal();
    }

    confirmTempPassword() {
        const account = this.tempAccount();
        if (!account) return;

        if (!this.ownerPassword()) {
            this.tempError.set("Entrez votre mot de passe.");
            return;
        }

        this.busy.set(true);
        this.tempError.set(null);

        this.owner.setTemporaryPassword(this.id, account.id, this.ownerPassword()).subscribe({
            next: (res) => {
                this.busy.set(false);
                this.tempPassword.set(res.password);
            },
            error: (err: HttpErrorResponse) => {
                this.busy.set(false);
                this.tempError.set(err.error?.message ?? "Impossible de créer le mot de passe.");
            },
        });
    }

    closePasswordDialog() {
        if (this.busy()) return;
        this.passwordDialog().nativeElement.close();
    }

    onPasswordCancel(event: Event) {
        if (this.busy()) event.preventDefault();
    }

    // Le mot de passe ne reste pas en mémoire une fois la fenêtre fermée
    onPasswordClosed() {
        this.tempPassword.set(null);
        this.tempAccount.set(null);
        this.ownerPassword.set("");
    }

    copy() {
        copyText(this.credentials()).then((ok) =>
            ok ? this.copied.set(true) : this.copyFailed.set(true),
        );
    }

    // Abonnement : ce que voit le propriétaire en premier dans le bloc
    access = computed(() => {
        if (!this.shop.hasValue()) return null;
        const shop = this.shop.value();
        const state = shopStateOf(shop);

        let title = "Accès sans date de fin";
        if (shop.access_ends_at) {
            // access_ends_at est le premier instant sans accès : le dernier jour est la veille
            const lastDay = new Date(new Date(shop.access_ends_at).getTime() - 1000);
            const ended = lastDay.getTime() < Date.now();
            title = `${ended ? "Accès terminé le" : "Accès jusqu'au"} ${this.dayLabel(lastDay)}`;
        }

        // La phrase du dessous dit ce qui reste, sans répéter la date
        let note = "Ni essai ni paiement enregistré";
        if (shop.access_ends_at && (state.state === "paid" || state.state === "trial")) {
            const days = Math.ceil(
                (new Date(shop.access_ends_at).getTime() - Date.now()) / 86_400_000,
            );
            const left = `encore ${days} jour${days > 1 ? "s" : ""}`;
            note = state.state === "paid" ? `Payée, ${left}` : `Essai, ${left}`;
        } else if (state.state === "suspended") {
            note = "Suspendue : plus personne ne peut s'y connecter";
        } else if (state.detail) {
            note = `${state.label}, ${state.detail}`;
        }

        return { title, note, tone: state.tone };
    });

    protected plans = PLANS;

    // Changer la formule sans paiement (un geste, une erreur à corriger) ; le mot de passe est redemandé
    async changePlan(plan: PlanKey) {
        if (!this.shop.hasValue() || this.shop.value().plan === plan) return;

        const label = planOf(plan)!.label;
        const done = await this.secure().ask({
            title: `Passer en formule ${label} ?`,
            text:
                plan === "SOLO"
                    ? "Seul l'administrateur principal pourra travailler, et les fonctions de la formule Boutique se ferment. La date payée ne change pas."
                    : "Les employés et toutes les fonctions s'ouvrent. La date payée ne change pas.",
            confirmLabel: `Passer en ${label}`,
            run: (password) => this.owner.setPlan(this.id, plan, password),
        });
        if (!done) return;

        this.toast.show(`Formule ${label}`);
        this.shop.reload();
    }

    // Les deux durées proposées, avec la nouvelle date affichée sur le bouton
    extensions = computed(() => {
        const current = this.shop.hasValue() ? this.shop.value().paid_until : null;
        return [
            { months: 1, label: "+1 mois" },
            { months: 12, label: "+1 an" },
        ].map((option) => {
            const date = this.extendedDate(current, option.months);
            const until = this.dayLabel(this.toDate(date));
            return {
                ...option,
                date,
                until,
                aria: `Noter un paiement de ${option.label.slice(1)}, accès jusqu'au ${until}`,
            };
        });
    });

    // Prolonge à partir de la dernière date payée si elle est à venir, sinon d'aujourd'hui
    extendedDate(current: string | null, months: number) {
        return extendedDate(current, months);
    }

    private payments = viewChild(ShopPayments);

    // Une prolongation est un paiement : la fenêtre « Noter un paiement » s'ouvre avec la durée choisie,
    // pour que le paiement soit gardé et que le partenaire touche sa part.
    // Un geste gratuit passe par « Autre date ou jours d'essai ».
    extend(months: number) {
        this.payments()?.openPay(months);
    }

    // Seul appel restant : retirer la date payée (les dates se choisissent dans le formulaire)
    async savePaidUntil(value: string | null) {
        this.error.set(null);

        const done = await this.secure().ask({
            title: value ? "Changer la date payée ?" : "Retirer la date payée ?",
            text: value
                ? `Accès payé jusqu'au ${this.dayLabel(this.toDate(value), true)} inclus.`
                : "La boutique garde seulement son essai, s'il en reste un.",
            confirmLabel: value ? "Enregistrer" : "Retirer la date",
            danger: !value,
            run: (password) => this.owner.setPaidUntil(this.id, value, password),
        });
        if (!done) return;

        this.toast.show(
            value
                ? `Accès payé jusqu'au ${this.dayLabel(this.toDate(value), true)} inclus`
                : "Date de paiement retirée",
        );
        this.shop.reload();
    }

    // Réglage libre, replié sous le lien "Autre date ou jours d'essai"
    moreOpen = signal(false);
    paidUntil = signal("");
    trialDays = signal<number | null>(null);
    formError = signal<string | null>(null);

    toggleMore() {
        const opening = !this.moreOpen();
        this.moreOpen.set(opening);
        this.formError.set(null);

        // La date proposée est celle déjà enregistrée : on la corrige plutôt que de la retaper
        if (opening && this.shop.hasValue()) {
            this.paidUntil.set(this.shop.value().paid_until ?? "");
            this.trialDays.set(null);
        }
    }

    // Un seul bouton pour la date payée et les jours d'essai : on n'envoie que ce qui a changé
    async saveMore() {
        const current = this.shop.hasValue() ? this.shop.value().paid_until : null;
        const date = this.paidUntil();
        const days = this.trialDays();
        const dateChanged = !!date && date !== current;

        if (days !== null && (!Number.isInteger(days) || days < 1 || days > 365)) {
            this.formError.set("Indiquez un nombre de jours d'essai entre 1 et 365.");
            return;
        }
        if (!dateChanged && days === null) {
            this.formError.set("Choisissez une date ou un nombre de jours d'essai.");
            return;
        }

        this.formError.set(null);

        // Le résumé montre ce qui sera enregistré avant de demander le mot de passe
        const lines = [];
        if (dateChanged) {
            lines.push(`Accès payé jusqu'au ${this.dayLabel(this.toDate(date), true)} inclus.`);
        }
        if (days !== null) {
            lines.push(`${days} jour${days > 1 ? "s" : ""} d'essai à partir d'aujourd'hui.`);
        }

        const done = await this.secure().ask({
            title: "Enregistrer l'abonnement ?",
            text: lines.join(" "),
            confirmLabel: "Enregistrer",
            run: (password) =>
                from(
                    (async () => {
                        if (dateChanged) {
                            await firstValueFrom(this.owner.setPaidUntil(this.id, date, password));
                        }
                        if (days !== null) {
                            await firstValueFrom(this.owner.setTrial(this.id, days, password));
                        }
                        return true;
                    })(),
                ),
        });
        if (!done) return;

        this.toast.show("Abonnement enregistré");
        this.moreOpen.set(false);
        this.shop.reload();
    }

    async removeTrial() {
        this.formError.set(null);

        const done = await this.secure().ask({
            title: "Retirer l'essai ?",
            text: "La boutique garde seulement sa date payée, s'il y en a une.",
            confirmLabel: "Retirer l'essai",
            danger: true,
            run: (password) => this.owner.setTrial(this.id, null, password),
        });
        if (!done) return;

        this.toast.show("Essai retiré");
        this.moreOpen.set(false);
        this.shop.reload();
    }

    // Les dates AAAA-MM-JJ sont lues à midi pour éviter un décalage de fuseau
    private toDate(day: string) {
        return new Date(`${day}T12:00:00`);
    }

    // "12 déc.", avec l'année seulement si ce n'est pas celle en cours
    private dayLabel(date: Date, long = false) {
        const otherYear = date.getFullYear() !== new Date().getFullYear();
        return date.toLocaleDateString("fr-FR", {
            day: "numeric",
            month: long ? "long" : "short",
            year: otherYear || long ? "numeric" : undefined,
        });
    }

    askSuspend() {
        this.error.set(null);
        this.suspendDialog().nativeElement.showModal();
    }

    closeSuspend() {
        if (this.busy()) return;
        this.suspendDialog().nativeElement.close();
    }

    setStatus(status: "ACTIVE" | "SUSPENDED") {
        this.busy.set(true);
        this.error.set(null);

        this.owner.setStatus(this.id, status).subscribe({
            next: () => {
                this.busy.set(false);
                if (this.suspendDialog().nativeElement.open)
                    this.suspendDialog().nativeElement.close();
                this.shop.reload();
            },
            error: (err: HttpErrorResponse) => {
                this.fail(err, "Impossible de changer le statut.");
                if (this.suspendDialog().nativeElement.open)
                    this.suspendDialog().nativeElement.close();
            },
        });
    }

    askDelete() {
        this.error.set(null);
        this.deleteDialog().nativeElement.showModal();
    }

    closeDelete() {
        if (this.busy()) return;
        this.deleteDialog().nativeElement.close();
    }

    remove() {
        this.busy.set(true);

        this.owner.deleteShop(this.id).subscribe({
            next: () => {
                this.busy.set(false);
                this.deleteDialog().nativeElement.close();
                this.router.navigate(["/owner/shops"]);
            },
            error: (err: HttpErrorResponse) => {
                this.fail(err, "Impossible de supprimer la boutique.");
                this.deleteDialog().nativeElement.close();
            },
        });
    }

    // Effacement définitif : trois confirmations, chacune avec un bouton différent
    purgeStep = signal(1);
    purgePassword = signal("");
    purgeError = signal<string | null>(null);

    askPurge() {
        this.error.set(null);
        this.purgeStep.set(1);
        this.purgePassword.set("");
        this.purgeError.set(null);
        this.purgeDialog().nativeElement.showModal();
    }

    closePurge() {
        if (this.busy()) return;
        this.purgeDialog().nativeElement.close();
    }

    confirmPurge() {
        if (this.purgeStep() < 3) {
            this.purgeStep.update((step) => step + 1);
            return;
        }

        // La dernière étape redemande le mot de passe du propriétaire
        if (!this.purgePassword()) {
            this.purgeError.set("Entrez votre mot de passe.");
            return;
        }

        this.busy.set(true);
        this.purgeError.set(null);
        const name = this.shop.hasValue() ? this.shop.value().name : "La boutique";

        this.owner.purgeShop(this.id, this.purgePassword()).subscribe({
            next: () => {
                this.busy.set(false);
                this.purgeDialog().nativeElement.close();
                this.toast.show(`${name} a été effacée définitivement`);
                this.router.navigate(["/owner/shops"]);
            },
            // L'erreur reste dans la fenêtre : mot de passe faux, boutique déjà payée
            error: (err: HttpErrorResponse) => {
                this.busy.set(false);
                this.purgeError.set(err.error?.message ?? "Impossible d'effacer la boutique.");
            },
        });
    }

    restore() {
        this.busy.set(true);
        this.error.set(null);

        this.owner.restoreShop(this.id).subscribe({
            next: () => {
                this.busy.set(false);
                this.toast.show("Boutique restaurée");
                this.shop.reload();
            },
            error: (err: HttpErrorResponse) =>
                this.fail(err, "Impossible de restaurer la boutique."),
        });
    }
}
