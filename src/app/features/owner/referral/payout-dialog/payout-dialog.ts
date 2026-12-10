import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, inject, output, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";

import { copyText } from "../../../../shared/copy-text";
import { Icon } from "../../../../shared/icon/icon";
import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { PasswordConfirm } from "../../password-confirm/password-confirm";
import { PAYOUT_METHOD_LABELS, Payout, fullName } from "../referral.model";
import { ReferralAdminService } from "../referral-admin.service";

export type PayoutAction = "send" | "paid" | "reject";

// Une demande de retrait : l'envoyer par le prestataire, la noter versée à la main (avec la référence
// du transfert) ou la refuser (avec le motif). Les trois redemandent le mot de passe.
@Component({
    selector: "app-payout-dialog",
    imports: [FormsModule, Icon, FcfaPipe, PasswordConfirm],
    templateUrl: "./payout-dialog.html",
    styleUrls: ["../../../../shared/dialog/dialog.css", "./payout-dialog.css"],
})
export class PayoutDialog {
    private referral = inject(ReferralAdminService);
    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");
    private passwordField = viewChild.required(PasswordConfirm);

    done = output<Payout>();

    payout = signal<Payout | null>(null);
    mode = signal<PayoutAction>("paid");
    text = signal("");
    password = signal("");
    busy = signal(false);
    error = signal<string | null>(null);
    copied = signal(false);

    protected methodLabels = PAYOUT_METHOD_LABELS;
    protected fullName = fullName;

    open(payout: Payout, mode: PayoutAction) {
        this.payout.set(payout);
        this.mode.set(mode);
        this.text.set("");
        this.error.set(null);
        this.copied.set(false);
        this.passwordField().reset();
        this.dialog().nativeElement.showModal();
    }

    close() {
        if (this.busy()) return;
        this.dialog().nativeElement.close();
    }

    onCancel(event: Event) {
        if (this.busy()) event.preventDefault();
    }

    async copyPhone() {
        const payout = this.payout();
        if (payout) this.copied.set(await copyText(payout.phone.replace(/\s/g, "")));
    }

    submit() {
        const payout = this.payout();
        const value = this.text().trim();
        if (!payout) return;

        if (this.mode() === "paid" && !value) {
            this.error.set("Indiquez la référence du transfert.");
            return;
        }
        if (this.mode() === "reject" && !value) {
            this.error.set("Indiquez le motif du refus.");
            return;
        }
        if (!this.password()) {
            this.error.set("Entrez votre mot de passe.");
            return;
        }

        this.busy.set(true);
        this.error.set(null);

        const request =
            this.mode() === "send"
                ? this.referral.sendPayout(payout.id, this.password())
                : this.mode() === "paid"
                  ? this.referral.markPaid(payout.id, value, this.password())
                  : this.referral.reject(payout.id, value, this.password());

        request.subscribe({
            next: (saved) => {
                this.busy.set(false);
                this.dialog().nativeElement.close();
                this.done.emit(saved);
            },
            error: (err: HttpErrorResponse) => {
                this.busy.set(false);
                this.error.set(err.error?.message ?? "Impossible d'enregistrer. Réessayez.");
            },
        });
    }
}
