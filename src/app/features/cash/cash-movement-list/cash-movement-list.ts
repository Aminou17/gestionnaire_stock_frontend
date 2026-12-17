import { Component, ElementRef, inject, input, signal, viewChild } from "@angular/core";
import { Router, RouterLink } from "@angular/router";

import { CashMovement } from "../../../core/cash/cash.model";
import {
    getMovementKind,
    getMovementLabel,
    getMovementReason,
    isIncome,
    MovementKind,
} from "../../../core/cash/cash-movements";
import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

@Component({
    selector: "app-cash-movement-list",
    imports: [RouterLink, ShopDatePipe, Icon, FcfaPipe],
    templateUrl: "./cash-movement-list.html",
    styleUrls: ["../../../shared/dialog/dialog.css", "./cash-movement-list.css"],
})
export class CashMovementList {
    movements = input.required<CashMovement[]>();
    emptyText = input("Rien pour le moment.");
    // La page des mouvements mélange plusieurs jours
    showDate = input(false);
    // Les lignes de ce groupe sont mises en couleur
    highlight = input<MovementKind | null>(null);

    private router = inject(Router);

    // La vente ouverte depuis la liste ramène ici avec le bouton Retour
    backState() {
        return { backTo: this.router.url, backLabel: this.backLabel() };
    }

    backLabel = input("Caisse");

    // Seules les ventes et leurs remboursements ont une fiche à ouvrir
    hasSale(movement: CashMovement) {
        return movement.type === "SALE" || movement.reference_type === "SALE_CANCELLATION";
    }

    protected selected = signal<CashMovement | null>(null);
    private detail = viewChild.required<ElementRef<HTMLDialogElement>>("detail");

    open(movement: CashMovement) {
        this.selected.set(movement);
        this.detail().nativeElement.showModal();
    }

    close() {
        this.detail().nativeElement.close();
    }

    // Ne rien renvoyer ici : Angular annule le clic si le gestionnaire renvoie false
    onBackdropClick(event: MouseEvent) {
        if (event.target === this.detail().nativeElement) {
            this.close();
        }
    }

    label(movement: CashMovement) {
        return movement.payment_method === "MOBILE_MONEY"
            ? `Vente #${movement.sale_number}`
            : getMovementLabel(movement);
    }

    isMobileMoney(movement: CashMovement) {
        return movement.payment_method === "MOBILE_MONEY";
    }

    reasonLabel = getMovementReason;
    income(movement: CashMovement) {
        return !this.isMobileMoney(movement) && isIncome(movement);
    }

    tone(movement: CashMovement) {
        const kind = getMovementKind(movement);
        if (!kind || kind !== this.highlight()) return null;
        return { deposit: "success", expense: "danger", order: "danger", withdrawal: "violet" }[kind];
    }
}
