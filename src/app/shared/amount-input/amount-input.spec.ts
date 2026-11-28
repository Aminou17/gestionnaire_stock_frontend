import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";

import { AmountInput } from "./amount-input";

@Component({
    imports: [ReactiveFormsModule, AmountInput],
    template: `<input appAmountInput [formControl]="price" />`,
})
class Host {
    price = new FormControl<number | null>(1500, Validators.required);
}

describe("AmountInput", () => {
    function render() {
        const fixture = TestBed.createComponent(Host);
        fixture.detectChanges();
        const input = fixture.nativeElement.querySelector("input") as HTMLInputElement;

        const type = (value: string) => {
            input.value = value;
            input.dispatchEvent(new Event("input"));
        };

        return { control: fixture.componentInstance.price, input, type };
    }

    it("shows the amount with a space between thousands and opens the number pad", () => {
        const { input } = render();

        expect(input.value).toBe("1\u00a0500");
        expect(input.type).toBe("text");
        expect(input.getAttribute("inputmode")).toBe("numeric");
    });

    it("keeps only the digits and gives a number to the form", () => {
        const { control, input, type } = render();

        type("25a00 00");

        expect(input.value).toBe("250\u00a0000");
        expect(control.value).toBe(250000);
    });

    it("gives null when the field is emptied, so required still works", () => {
        const { control, type } = render();

        type("");

        expect(control.value).toBeNull();
        expect(control.hasError("required")).toBe(true);
    });
});
