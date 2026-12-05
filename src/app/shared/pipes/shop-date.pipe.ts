import { LOCALE_ID, Pipe, PipeTransform, inject } from "@angular/core";

import { shopFormatDate, shopTimeZone } from "../shop-time";

type DateValue = string | number | Date | null | undefined;

// Remplace le pipe date d'Angular : mêmes formats, mais les heures sont celles de la boutique.
// Recalculé si le fuseau change (connexion à une autre boutique), sinon le résultat est gardé.
@Pipe({ name: "date", pure: false })
export class ShopDatePipe implements PipeTransform {
    private locale = inject(LOCALE_ID);
    private last: { value: DateValue; format: string; zone: string | null; text: string | null } | null =
        null;

    transform(value: DateValue, format = "mediumDate"): string | null {
        const zone = shopTimeZone();
        const last = this.last;
        if (last && last.value === value && last.format === format && last.zone === zone) return last.text;

        const text = value === null || value === undefined || value === "" ? null : shopFormatDate(value, format, this.locale, zone);
        this.last = { value, format, zone, text };
        return text;
    }
}
