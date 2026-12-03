import { Pipe, PipeTransform } from "@angular/core";

import { Unit, formatQuantity } from "./quantity";

// {{ 2.5 | quantity: "METER" }} affiche « 2,5 m » ; une pièce reste « 3 »
@Pipe({ name: "quantity" })
export class QuantityPipe implements PipeTransform {
    transform(value: number | string | null | undefined, unit?: Unit | null): string {
        return formatQuantity(Number(value ?? 0), unit);
    }
}
