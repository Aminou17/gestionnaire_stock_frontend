import { Directive, ElementRef, forwardRef, inject } from "@angular/core";
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from "@angular/forms";

// Assez pour tous les prix de l'application, et le nombre reste exact
const MAX_DIGITS = 9;

const formatter = new Intl.NumberFormat("fr-FR");

// Même espace que le pipe fcfa : l'espace fine du français se voit à peine dans un champ
const format = (value: number | null) =>
    value === null ? "" : formatter.format(value).replace(/\u202f/g, "\u00a0");

// Champ de montant en francs : on lit "13 500" pendant la saisie, le formulaire reçoit le nombre 13500.
// Champ texte avec clavier numérique, car un champ number n'affiche pas l'espace des milliers.
@Directive({
    selector: "input[appAmountInput]",
    host: {
        type: "text",
        inputmode: "numeric",
        autocomplete: "off",
        "(input)": "onInput()",
        "(blur)": "onTouched()",
    },
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => AmountInput),
            multi: true,
        },
    ],
})
export class AmountInput implements ControlValueAccessor {
    private input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

    private onChange: (value: number | null) => void = () => {};
    protected onTouched: () => void = () => {};

    writeValue(value: number | null) {
        this.input.value = format(value ?? null);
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
        const input = this.input;

        // Le curseur reste après le même chiffre, même quand une espace apparaît ou disparaît
        const caret = input.selectionStart ?? input.value.length;
        const digitsBefore = input.value.slice(0, caret).replace(/\D/g, "").length;

        const digits = input.value.replace(/\D/g, "").slice(0, MAX_DIGITS);
        const value = digits ? Number(digits) : null;
        input.value = format(value);

        let position = 0;
        for (let seen = 0; position < input.value.length && seen < digitsBefore; position++) {
            if (/\d/.test(input.value[position])) seen++;
        }
        input.setSelectionRange(position, position);

        this.onChange(value);
    }
}
