import { Pipe, PipeTransform } from "@angular/core";

import { Unit, priceLine } from "./quantity";

// {{ item | priceLine }} : « 3 × 500 F » ou « 2,5 m à 10 000 F / 3 m »
@Pipe({ name: "priceLine" })
export class PriceLinePipe implements PipeTransform {
    transform(item: {
        quantity: number;
        unit_price?: number;
        unitPrice?: number;
        unit?: Unit | null;
        sale_step?: number | null;
    }): string {
        return priceLine(
            item.quantity,
            item.unit_price ?? item.unitPrice ?? 0,
            item.unit,
            item.sale_step,
        );
    }
}
