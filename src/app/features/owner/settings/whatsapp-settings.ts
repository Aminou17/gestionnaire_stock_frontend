import { HttpErrorResponse } from "@angular/common/http";
import { Component, effect, inject, signal, untracked } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { rxResource } from "@angular/core/rxjs-interop";

import { OwnerShopService } from "../owner-shop.service";
import { PageHeader } from "../../../layout/page-header/page-header";
import { ToastService } from "../../../shared/toast/toast.service";

@Component({
    selector: "app-whatsapp-settings",
    imports: [FormsModule, PageHeader],
    templateUrl: "./whatsapp-settings.html",
    styleUrl: "./whatsapp-settings.css",
})
export class WhatsappSettingsPage {
    private owner = inject(OwnerShopService);
    private toast = inject(ToastService);
    protected settings = rxResource({ stream: () => this.owner.getWhatsapp() });
    protected number = signal("");
    protected saving = signal(false);
    protected error = signal("");
    private filled = false;

    constructor() {
        effect(() => {
            if (!this.settings.hasValue() || this.filled) return;
            const value = this.settings.value();
            untracked(() => {
                this.number.set(value.whatsapp ?? "");
                this.filled = true;
            });
        });
    }

    save() {
        const value = this.number().trim();
        const digits = value.replace(/[\s().-]/g, "").replace(/^\+/, "");
        this.error.set("");
        if (digits && !/^\d{8,15}$/.test(digits)) {
            this.error.set("Saisissez le numéro au format international, par exemple 22670000000.");
            return;
        }
        this.saving.set(true);
        this.owner.setWhatsapp(value).subscribe({
            next: (result) => {
                this.number.set(result.whatsapp ?? "");
                this.filled = true;
                this.saving.set(false);
                this.settings.reload();
                this.toast.show("Numéro WhatsApp enregistré");
            },
            error: (err: HttpErrorResponse) => {
                this.saving.set(false);
                this.error.set(err.error?.message ?? "Impossible d'enregistrer le numéro.");
            },
        });
    }
}
