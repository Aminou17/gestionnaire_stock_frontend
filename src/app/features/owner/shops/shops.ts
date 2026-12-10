import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, computed, inject, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, RouterLink } from "@angular/router";

import { ActionItem, ActionMenu } from "../../../shared/action-menu/action-menu";
import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { EmptyState } from "../../../shared/empty-state/empty-state";
import { Pagination, clientPaging } from "../../../shared/pagination/pagination";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";
import { NewShopDialog } from "../new-shop-dialog/new-shop-dialog";
import { OwnedShop, ShopStatus } from "../owned-shop.model";
import { OwnerShopService } from "../owner-shop.service";
import { PasswordConfirm } from "../password-confirm/password-confirm";
import { sameNameHints } from "../same-name";
import { ShopFilter, StateTone, shopStateOf, stateText } from "../shop-state";

type View = "all" | ShopFilter;

// Une puce par état ; chaque boutique est dans une seule, les supprimées à part
const FILTERS: { id: ShopFilter; label: string; tone: StateTone }[] = [
    { id: "trial", label: "En essai", tone: "primary" },
    { id: "paid", label: "Payées", tone: "success" },
    { id: "free", label: "Accès libre", tone: "success" },
    { id: "follow_up", label: "À relancer", tone: "warning" },
    { id: "suspended", label: "Suspendues", tone: "danger" },
    { id: "deleted", label: "Supprimées", tone: "neutral" },
];

// Une boutique supprimée est effacée pour de bon après ce délai
const KEPT_DAYS = 90;
const DAY = 86_400_000;

@Component({
    selector: "app-shops",
    imports: [
        FormsModule,
        PasswordConfirm,
        RouterLink,
        PageHeader,
        Icon,
        ActionMenu,
        NewShopDialog,
        Pagination,
        EmptyState,
        ShopDatePipe,
    ],
    templateUrl: "./shops.html",
    styleUrls: ["../../../shared/dialog/dialog.css", "./shops.css"],
})
export class Shops {
    protected actionsOf(shop: OwnedShop): ActionItem[] {
        return [
            { id: "trial", label: "Modifier l'essai", icon: "clock" },
            shop.status === "ACTIVE"
                ? { id: "suspend", label: "Suspendre", icon: "ban" }
                : { id: "reactivate", label: "Réactiver", icon: "undo" },
            { id: "delete", label: "Supprimer", icon: "trash", danger: true, separated: true },
        ];
    }

    private owner = inject(OwnerShopService);

    private newShop = viewChild.required(NewShopDialog);
    private confirm = viewChild.required<ElementRef<HTMLDialogElement>>("confirm");
    private trialDialog = viewChild.required<ElementRef<HTMLDialogElement>>("trialDialog");
    private deleteDialog = viewChild.required<ElementRef<HTMLDialogElement>>("deleteDialog");

    shops = rxResource({ stream: () => this.owner.getShops() });

    search = signal("");

    // L'accueil ouvre la liste déjà filtrée (?vue=trial)
    view = signal<View>(this.initialView());

    private initialView(): View {
        const wanted = inject(ActivatedRoute).snapshot.queryParamMap.get("vue");
        return FILTERS.some((f) => f.id === wanted) ? (wanted as ShopFilter) : "all";
    }

    // Chaque boutique avec son état, calculé une seule fois
    private every = computed(() =>
        (this.shops.hasValue() ? this.shops.value() : []).map((shop) => ({
            shop,
            state: shopStateOf(shop),
        })),
    );

    // "Toutes" ne compte pas les supprimées, qui ont leur propre puce
    allCount = computed(
        () => this.every().filter(({ state }) => state.filter !== "deleted").length,
    );

    // Sous le titre : le nombre de boutiques et celles qui paient
    headline = computed(() => {
        if (!this.shops.hasValue()) return "";
        const total = this.allCount();
        const paid = this.every().filter(({ state }) => state.filter === "paid").length;
        const count = `${total} boutique${total > 1 ? "s" : ""}`;
        return paid > 0 ? `${count}, dont ${paid} payante${paid > 1 ? "s" : ""}` : count;
    });

    // Les puces vides sont cachées, sauf celle qui est choisie
    filters = computed(() =>
        FILTERS.map((filter) => ({
            ...filter,
            count: this.every().filter(({ state }) => state.filter === filter.id).length,
        })).filter((filter) => filter.count > 0 || this.view() === filter.id),
    );

    // Sur téléphone, les puces deviennent une seule liste déroulante
    setView(value: string) {
        this.view.set(value as View);
    }

    list = computed(() => {
        const term = this.search().trim().toLowerCase();
        const view = this.view();

        return this.every().filter(
            ({ shop, state }) =>
                (view === "all" ? state.filter !== "deleted" : state.filter === view) &&
                (!term ||
                    [
                        shop.name,
                        shop.admin_name,
                        shop.admin_email,
                        shop.phone,
                        shop.city,
                        shop.country,
                    ].some((value) => value?.toLowerCase().includes(term))),
        );
    });

    paging = clientPaging(
        () => this.list(),
        "shops",
        () => this.search() + this.view(),
    );

    // Boutique en cours de suspension, en attente de confirmation
    pending = signal<OwnedShop | null>(null);
    updating = signal<number | null>(null);
    actionError = signal<string | null>(null);

    // Sous le nom : l'administrateur et la ville, rien de plus
    // Deux boutiques du même nom, même ville et même administrateur : on montre ce qui les distingue
    private hints = computed(() => sameNameHints(this.every().map(({ shop }) => shop)));

    subtitle(shop: OwnedShop) {
        const hint = this.hints().get(shop.id);
        if (hint && hint !== shop.city && hint !== shop.admin_name) return hint;

        return [shop.admin_name, shop.city].filter(Boolean).join(" · ") || "Aucun administrateur";
    }

    // Sur ordinateur, l'administrateur a sa colonne : sous le nom, la ville et l'inscription
    placeLine(shop: OwnedShop) {
        const since = new Date(shop.created_at).toLocaleDateString("fr-FR", {
            day: "numeric",
            month: "short",
            year: "numeric",
        });
        return [shop.city, `inscrite le ${since}`].filter(Boolean).join(" · ");
    }

    purgeLabel(shop: OwnedShop) {
        const left = Math.ceil(
            (new Date(shop.deleted_at!).getTime() + KEPT_DAYS * DAY - Date.now()) / DAY,
        );
        return left > 1 ? `Effacée dans ${left} jours` : "Effacée demain";
    }

    protected stateText = stateText;

    // Boutique dont on change l'essai, et la durée saisie (vide : retirer l'essai)
    trialShop = signal<OwnedShop | null>(null);
    trialDays = signal<number | null>(null);
    trialError = signal<string | null>(null);
    savingTrial = signal(false);
    // Mot de passe du propriétaire : un essai est un accès offert
    trialPassword = signal("");

    askTrial(shop: OwnedShop) {
        this.trialShop.set(shop);
        this.trialDays.set(null);
        this.trialError.set(null);
        this.trialPassword.set("");
        this.trialDialog().nativeElement.showModal();
    }

    closeTrial() {
        if (this.savingTrial()) return;
        this.trialDialog().nativeElement.close();
    }

    onTrialCancel(event: Event) {
        if (this.savingTrial()) event.preventDefault();
    }

    saveTrial() {
        const shop = this.trialShop();
        if (!shop) return;

        const days = this.trialDays();
        if (days !== null && (!Number.isInteger(days) || days < 1 || days > 365)) {
            this.trialError.set("Indiquez un nombre de jours entre 1 et 365.");
            return;
        }
        if (!this.trialPassword()) {
            this.trialError.set("Entrez votre mot de passe.");
            return;
        }

        this.savingTrial.set(true);
        this.trialError.set(null);

        this.owner.setTrial(shop.id, days, this.trialPassword()).subscribe({
            next: () => {
                this.savingTrial.set(false);
                this.trialDialog().nativeElement.close();
                this.shops.reload();
            },
            error: (err: HttpErrorResponse) => {
                this.savingTrial.set(false);
                this.trialError.set(err.error?.message ?? "Impossible de changer l'essai.");
            },
        });
    }

    openNewShop() {
        this.newShop().open();
    }

    onMenu(shop: OwnedShop, action: string) {
        if (action === "trial") this.askTrial(shop);
        if (action === "suspend") this.askSuspend(shop);
        if (action === "reactivate") this.reactivate(shop);
        if (action === "delete") this.askDelete(shop);
    }

    askSuspend(shop: OwnedShop) {
        this.pending.set(shop);
        this.actionError.set(null);
        this.confirm().nativeElement.showModal();
    }

    closeConfirm() {
        if (this.updating() !== null) return;
        this.confirm().nativeElement.close();
    }

    onConfirmCancel(event: Event) {
        if (this.updating() !== null) event.preventDefault();
    }

    confirmSuspend() {
        const shop = this.pending();
        if (!shop) return;
        this.changeStatus(shop, "SUSPENDED");
    }

    reactivate(shop: OwnedShop) {
        this.actionError.set(null);
        this.changeStatus(shop, "ACTIVE");
    }

    private changeStatus(shop: OwnedShop, status: ShopStatus) {
        this.updating.set(shop.id);

        this.owner.setStatus(shop.id, status).subscribe({
            next: () => {
                this.updating.set(null);
                if (this.confirm().nativeElement.open) this.confirm().nativeElement.close();
                this.shops.reload();
            },
            error: (err: HttpErrorResponse) => {
                this.updating.set(null);
                this.actionError.set(err.error?.message ?? "Impossible de changer le statut.");
            },
        });
    }

    // Boutique en cours de suppression, en attente de confirmation
    deleting = signal<OwnedShop | null>(null);

    askDelete(shop: OwnedShop) {
        this.deleting.set(shop);
        this.actionError.set(null);
        this.deleteDialog().nativeElement.showModal();
    }

    closeDelete() {
        if (this.updating() !== null) return;
        this.deleteDialog().nativeElement.close();
    }

    onDeleteCancel(event: Event) {
        if (this.updating() !== null) event.preventDefault();
    }

    confirmDelete() {
        const shop = this.deleting();
        if (!shop) return;

        this.updating.set(shop.id);
        this.owner.deleteShop(shop.id).subscribe({
            next: () => {
                this.updating.set(null);
                this.deleteDialog().nativeElement.close();
                this.shops.reload();
            },
            error: (err: HttpErrorResponse) => {
                this.updating.set(null);
                this.actionError.set(err.error?.message ?? "Impossible de supprimer la boutique.");
            },
        });
    }

    restore(shop: OwnedShop) {
        this.actionError.set(null);
        this.updating.set(shop.id);

        this.owner.restoreShop(shop.id).subscribe({
            next: () => {
                this.updating.set(null);
                this.view.set("all");
                this.shops.reload();
            },
            error: (err: HttpErrorResponse) => {
                this.updating.set(null);
                this.actionError.set(err.error?.message ?? "Impossible de restaurer la boutique.");
            },
        });
    }
}
