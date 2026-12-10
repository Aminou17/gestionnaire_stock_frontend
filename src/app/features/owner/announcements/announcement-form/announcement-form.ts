import { HttpErrorResponse } from "@angular/common/http";
import { Component, computed, inject, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";

import { AnnouncementAction } from "../../../../core/announcements/announcement.model";
import { AnnouncementService } from "../../../../core/announcements/announcement.service";
import { PageHeader } from "../../../../layout/page-header/page-header";
import { BackLink } from "../../../../shared/back-link/back-link";
import { Icon } from "../../../../shared/icon/icon";
import { ShopDatePipe } from "../../../../shared/pipes/shop-date.pipe";
import { OwnerShopService } from "../../owner-shop.service";
import { ACTION_LABELS } from "../action-labels";
import { SENT_URL } from "../sent-url";

export const MAX_SUBJECT = 120;
export const MAX_BODY = 2000;

// Écrire une annonce aux boutiques, tout de suite ou programmée, avec son aperçu à côté.
// La même page modifie une annonce programmée pas encore partie.
@Component({
    selector: "app-announcement-form",
    imports: [FormsModule, PageHeader, BackLink, Icon, ShopDatePipe],
    templateUrl: "./announcement-form.html",
    styleUrl: "./announcement-form.css",
})
export class AnnouncementForm {
    private service = inject(AnnouncementService);
    private owner = inject(OwnerShopService);
    private router = inject(Router);
    private route = inject(ActivatedRoute);

    protected id = Number(this.route.snapshot.paramMap.get("id")) || null;
    // Depuis la fiche d'une boutique, elle est déjà choisie
    private presetShop = Number(this.route.snapshot.queryParamMap.get("shop")) || null;
    protected back = this.id ? `${SENT_URL}&id=${this.id}` : SENT_URL;
    protected actionLabels = ACTION_LABELS;
    protected maxSubject = MAX_SUBJECT;
    protected maxBody = MAX_BODY;
    protected now = new Date();

    subject = signal("");
    body = signal("");
    action = signal<AnnouncementAction | "">("");
    audience = signal<"ALL" | "SELECTED">(this.presetShop ? "SELECTED" : "ALL");
    selected = signal<number[]>(this.presetShop ? [this.presetShop] : []);
    scheduled = signal(false);
    // Valeur d'un champ datetime-local, à l'heure de l'appareil
    sendAt = signal("");

    saving = signal(false);
    error = signal<string | null>(null);

    private allShops = rxResource({ stream: () => this.owner.getShops() });
    shops = computed(() =>
        (this.allShops.hasValue() ? this.allShops.value() : []).filter(
            (shop) => !shop.deleted_at && shop.status === "ACTIVE",
        ),
    );

    // Recherche dans la liste des boutiques quand on les choisit une à une
    search = signal("");
    visibleShops = computed(() => {
        const term = this.search().trim().toLowerCase();
        return term
            ? this.shops().filter((shop) => shop.name.toLowerCase().includes(term))
            : this.shops();
    });

    recipientCount = computed(() =>
        this.audience() === "ALL" ? this.shops().length : this.selected().length,
    );

    // Le bouton dit ce qui va se passer : "Envoyer à 8 boutiques"
    submitLabel = computed(() => {
        const count = this.recipientCount();
        const shops = `${count} ${count > 1 ? "boutiques" : "boutique"}`;
        if (this.id) return "Enregistrer";
        return this.scheduled() ? `Programmer pour ${shops}` : `Envoyer à ${shops}`;
    });

    ready = computed(
        () =>
            !!this.subject().trim() &&
            !!this.body().trim() &&
            (this.audience() === "ALL" || this.selected().length > 0) &&
            (!this.scheduled() || !!this.sendAt()),
    );

    constructor() {
        if (!this.id) return;

        this.service.getOne(this.id).subscribe({
            next: (sent) => {
                this.subject.set(sent.subject);
                this.body.set(sent.body);
                this.action.set(sent.action ?? "");
                this.audience.set(sent.audience);
                this.selected.set(sent.recipients.map((r) => r.shop_id));
                this.scheduled.set(true);
                this.sendAt.set(toLocalInput(sent.send_at));
            },
            error: () => this.error.set("Impossible de charger ce message."),
        });
    }

    toggleShop(id: number) {
        this.selected.update((ids) =>
            ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id],
        );
    }

    submit() {
        if (!this.ready() || this.saving()) return;

        this.saving.set(true);
        this.error.set(null);

        this.service
            .save(
                {
                    subject: this.subject().trim(),
                    body: this.body().trim(),
                    action: this.action() || null,
                    audience: this.audience(),
                    shopIds: this.audience() === "SELECTED" ? this.selected() : [],
                    sendAt: this.scheduled() ? new Date(this.sendAt()).toISOString() : null,
                },
                this.id,
            )
            .subscribe({
                // L'annonce s'ouvre dans la boîte, à la place du formulaire dans l'historique
                next: (saved) =>
                    this.router.navigate(["/owner/support"], {
                        queryParams: { onglet: "annonces", id: saved.id },
                        replaceUrl: true,
                    }),
                error: (err: HttpErrorResponse) => {
                    this.saving.set(false);
                    this.error.set(err.error?.message ?? "L'envoi a échoué, réessayez.");
                },
            });
    }
}

function toLocalInput(iso: string) {
    const date = new Date(iso);
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
}
