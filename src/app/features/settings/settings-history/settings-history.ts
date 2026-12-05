import { Component, inject, input } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { SettingsHistoryService } from "./settings-history.service";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

@Component({
    selector: "app-settings-history",
    imports: [ShopDatePipe],
    templateUrl: "./settings-history.html",
    styleUrl: "./settings-history.css",
})
export class SettingsHistory {
    private historyService = inject(SettingsHistoryService);

    // Actions du journal d'audit qui modifient ce réglage
    actions = input.required<string[]>();

    // La page l'augmente après chaque enregistrement pour relire la dernière modification
    version = input(0);

    change = rxResource({
        params: () => ({ actions: this.actions(), version: this.version() }),
        stream: ({ params }) => this.historyService.getLastChange(params.actions),
    });
}
