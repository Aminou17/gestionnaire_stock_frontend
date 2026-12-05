import { Pipe, PipeTransform } from "@angular/core";

import { Unit, formatPriceText } from "./quantity";

// {{ product.sale_price | formatPrice: product.unit : product.sale_step }} : « 10 000 F / 3 m » ou « 500 F »
@Pipe({ name: "formatPrice" })
export class FormatPricePipe implements PipeTransform {
    transform(
        unitPrice: number | null | undefined,
        unit?: Unit | null,
        size?: number | null,
    ): string {
        return formatPriceText(Number(unitPrice ?? 0), unit, size);
    }
}
