import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";

import { PageHeader } from "../../../../layout/page-header/page-header";
import { Icon } from "../../../../shared/icon/icon";
import { SubscriptionsSwitch } from "../../subscriptions-switch/subscriptions-switch";

// Paiement des abonnements : l'interrupteur général, puis les liens vers les tarifs et les paiements reçus
@Component({
    selector: "app-payment-settings",
    imports: [RouterLink, PageHeader, Icon, SubscriptionsSwitch],
    templateUrl: "./payment-settings.html",
    styleUrls: ["../settings-rows.css", "./payment-settings.css"],
})
export class PaymentSettings {}
