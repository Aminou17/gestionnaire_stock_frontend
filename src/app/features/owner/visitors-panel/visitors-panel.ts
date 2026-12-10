import { DatePipe } from "@angular/common";
import { Component, ElementRef, computed, inject, input, signal, viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";
import { of } from "rxjs";

import { EmptyState } from "../../../shared/empty-state/empty-state";
import { Icon } from "../../../shared/icon/icon";
import { Pagination, storedPageSize } from "../../../shared/pagination/pagination";
import { isoFlagUrl } from "../../../shared/country-codes";
import { OwnerShopService } from "../owner-shop.service";
import { Period } from "../period";
import { REACH, agoLabel, eventLabel, placeLabel, rate } from "./visitor-labels";
import { Visitor, VisitorStage } from "./visitor.model";

const STAGES: { id: VisitorStage; label: string }[] = [
    { id: "all", label: "Tous" },
    { id: "signup", label: "Inscription commencée" },
    { id: "shop", label: "Boutique créée" },
    { id: "demo", label: "Démo" },
    { id: "returning", label: "Revenus" },
];

const DEVICE_ICONS = { phone: "smartphone", tablet: "tablet", desktop: "monitor" } as const;

// Onglet Visiteurs des Statistiques, comme les outils de mesure d'audience : combien de gens
// arrivent, jusqu'où ils vont, et pour chacun sa ville, son appareil, sa provenance et son parcours.
@Component({
    selector: "app-visitors-panel",
    imports: [DatePipe, RouterLink, EmptyState, Icon, Pagination],
    templateUrl: "./visitors-panel.html",
    styleUrls: ["../../../shared/dialog/dialog.css", "../detail-sheet.css", "./visitors-panel.css"],
})
export class VisitorsPanel {
    private owner = inject(OwnerShopService);

    period = input.required<Period>();

    protected stages = STAGES;
    protected reach = REACH;
    protected place = placeLabel;
    protected flag = isoFlagUrl;
    protected ago = agoLabel;
    protected step = eventLabel;
    protected deviceIcons = DEVICE_ICONS;

    stage = signal<VisitorStage>("all");
    pageNumber = signal(1);
    pageSize = storedPageSize("visitors");

    visitors = rxResource({
        params: () => ({
            period: this.period(),
            stage: this.stage(),
            page: this.pageNumber(),
            size: this.pageSize(),
        }),
        stream: ({ params }) =>
            this.owner.getVisitors(params.period, params.stage, params.page, params.size),
    });

    totals = computed(() => (this.visitors.hasValue() ? this.visitors.value().totals : null));

    // L'entonnoir : chaque étape avec sa part des visiteurs
    funnel = computed(() => {
        const t = this.totals();
        if (!t) return [];
        return [
            { label: "Visiteurs", value: t.visitors, share: null, tone: "primary" },
            { label: "Démo", value: t.demos, share: rate(t.demos, t.visitors), tone: "violet" },
            {
                label: "Inscriptions",
                value: t.signups_started,
                share: rate(t.signups_started, t.visitors),
                tone: "warning",
            },
            {
                label: "Boutiques",
                value: t.shops_created,
                share: rate(t.shops_created, t.visitors),
                tone: "success",
            },
        ];
    });

    setStage(value: string) {
        this.stage.set(value as VisitorStage);
        this.pageNumber.set(1);
    }

    setPageSize(size: number) {
        this.pageSize.set(size);
        this.pageNumber.set(1);
    }

    // "Chrome · Android · 3 pages · facebook.com"
    summary(visitor: Visitor) {
        const pages = visitor.page_views === 1 ? "1 page" : `${visitor.page_views} pages`;
        return [visitor.device_label, pages, visitor.source].filter(Boolean).join(" · ");
    }

    // --- petite fenêtre d'un visiteur

    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("visitorDialog");
    openedId = signal<string | null>(null);

    detail = rxResource({
        params: () => this.openedId(),
        stream: ({ params }) => (params ? this.owner.getVisitor(params) : of(null)),
    });

    open(visitor: Visitor) {
        this.openedId.set(visitor.id);
        this.dialog().nativeElement.showModal();
    }

    close() {
        this.dialog().nativeElement.close();
    }

    campaign(visitor: Visitor) {
        return [visitor.utm_source, visitor.utm_medium, visitor.utm_campaign]
            .filter(Boolean)
            .join(" · ");
    }
}
