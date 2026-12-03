import { Directive, ElementRef, forwardRef, inject } from "@angular/core";
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from "@angular/forms";

import { plainQuantity, readQuantity } from "./quantity";

// Champ de quantité : on tape 2,5 ou 2.5, le formulaire reçoit le nombre 2.5.
// Texte invalide : le formulaire reçoit NaN, que les validateurs refusent.
@Directive({
    selector: "input[appQuantityInput]",
    host: {
        type: "text",
        inputmode: "decimal",
        autocomplete: "off",
        "(input)": "onInput()",
        "(blur)": "onTouched()",
    },
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => QuantityInput),
            multi: true,
        },
    ],
})
export class QuantityInput implements ControlValueAccessor {
    private input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

    private onChange: (value: number | null) => void = () => {};
    protected onTouched: () => void = () => {};

    writeValue(value: number | null) {
        this.input.value = plainQuantity(value);
    }

    registerOnChange(fn: (value: number | null) => void) {
        this.onChange = fn;
    }

    registerOnTouched(fn: () => void) {
        this.onTouched = fn;
    }

    setDisabledState(disabled: boolean) {
        this.input.disabled = disabled;
    }

    protected onInput() {
        const text = this.input.value.trim();
        this.onChange(text ? (readQuantity(text) ?? NaN) : null);
    }
}
