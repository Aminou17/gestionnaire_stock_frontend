import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, inject, output, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";

import { copyText } from "../../../../shared/copy-text";
import { Icon } from "../../../../shared/icon/icon";
import { FcfaPipe } from "../../../../shared/pipes/fcfa.pipe";
import { PAYOUT_METHOD_LABELS, Payout, fullName } from "../referral.model";
import { ReferralAdminService } from "../referral-admin.service";

// Une demande de retrait : marquer comme versée (avec la référence du transfert) ou refuser (avec le motif)
@Component({
    selector: "app-payout-dialog",
    imports: [FormsModule, Icon, FcfaPipe],
    templateUrl: "./payout-dialog.html",
    styleUrls: ["../../../../shared/dialog/dialog.css", "./payout-dialog.css"],
})
export class PayoutDialog {
    private referral = inject(ReferralAdminService);
    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");

    done = output<Payout>();

    payout = signal<Payout | null>(null);
    mode = signal<"paid" | "reject">("paid");
    text = signal("");
    busy = signal(false);
    error = signal<string | null>(null);
    copied = signal(false);

    protected methodLabels = PAYOUT_METHOD_LABELS;
    protected fullName = fullName;

    open(payout: Payout, mode: "paid" | "reject") {
        this.payout.set(payout);
        this.mode.set(mode);
        this.text.set("");
        this.error.set(null);
        this.copied.set(false);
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

        if (!value) {
            this.error.set(
                this.mode() === "paid"
                    ? "Indiquez la référence du transfert."
                    : "Indiquez le motif du refus.",
            );
            return;
        }

        this.busy.set(true);
        this.error.set(null);

        const request =
            this.mode() === "paid"
                ? this.referral.markPaid(payout.id, value)
                : this.referral.reject(payout.id, value);

        request.subscribe({
            next: (saved) => {
                this.busy.set(false);
                this.dialog().nativeElement.close();
                this.done.emit(saved);
            },
            error: (err: HttpErrorResponse) => {
                this.busy.set(false);
                this.error.set(err.error?.message ?? "Impossible d'enregistrer.");
            },
        });
    }
}
