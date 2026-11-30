import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule } from "@angular/forms";

import { PhoneField } from "./phone-field";
import { ShopSettingsService } from "../../core/shop/shop-settings.service";

@Component({
    imports: [ReactiveFormsModule, PhoneField],
    template: `<app-phone-field [formControl]="phone" label="Téléphone" />`,
})
class Host {
    phone = new FormControl("");
}

describe("PhoneField", () => {
    let fixture: ComponentFixture<Host>;
    let el: HTMLElement;
    let shopCode: ReturnType<typeof signal<string>>;

    const codeButton = () => el.querySelector<HTMLButtonElement>("app-country-picker .trigger")!;
    const dial = () => codeButton().querySelector(".dial")!.textContent!.trim();
    const numberInput = () => el.querySelector<HTMLInputElement>("input[type='tel']")!;

    const type = (input: HTMLInputElement, value: string) => {
        input.value = value;
        input.dispatchEvent(new Event("input"));
        fixture.detectChanges();
    };

    const openList = (query: string) => {
        codeButton().click();
        fixture.detectChanges();
        type(el.querySelector<HTMLInputElement>("input[type='search']")!, query);
    };

    const pick = (query: string) => {
        openList(query);
        el.querySelector<HTMLButtonElement>("button.country")!.click();
        fixture.detectChanges();
    };

    beforeEach(async () => {
        shopCode = signal("242");
        TestBed.configureTestingModule({
            providers: [
                { provide: ShopSettingsService, useValue: { defaultCountryCode: shopCode } },
            ],
        });
        fixture = TestBed.createComponent(Host);
        el = fixture.nativeElement;
        fixture.detectChanges();
        await fixture.whenStable();
    });

    it("should start with the shop country code and no number", () => {
        expect(dial()).toBe("+242");
        expect(numberInput().value).toBe("");
        expect(fixture.componentInstance.phone.value).toBe("");
    });

    it("should write the international number in the form", () => {
        type(numberInput(), "66099060");

        expect(fixture.componentInstance.phone.value).toBe("+242 66 09 90 60");
    });

    it("should send an empty value when the number is cleared", () => {
        type(numberInput(), "66099060");
        type(numberInput(), "");

        expect(fixture.componentInstance.phone.value).toBe("");
    });

    it("should find a country by name without accents", () => {
        openList("cote");

        expect(el.querySelector("button.country")!.textContent).toContain("Côte d'Ivoire");
    });

    it("should accept a code that is not in the list", () => {
        pick("+998");

        expect(dial()).toBe("+998");
    });

    it("should say when no country matches", () => {
        openList("zzz");

        expect(el.textContent).toContain("Aucun pays trouvé");
    });

    it("should use the picked code for the value", () => {
        type(numberInput(), "66099060");
        pick("burkina");

        expect(fixture.componentInstance.phone.value).toBe("+226 66 09 90 60");
    });

    it("should fill both fields with a pasted international number", () => {
        type(numberInput(), "+33 6 12 34 56 78");

        expect(dial()).toBe("+33");
        expect(numberInput().value).toBe("6 12 34 56 78");
        expect(fixture.componentInstance.phone.value).toBe("+33 6 12 34 56 78");
    });

    it("should split a saved number into code and number", () => {
        fixture.componentInstance.phone.setValue("+226 66 09 90 60");
        fixture.detectChanges();

        expect(dial()).toBe("+226");
        expect(numberInput().value).toBe("66 09 90 60");
    });

    it("should give the shop code to a saved number without plus", () => {
        shopCode.set("226");
        fixture.componentInstance.phone.setValue("66099060");
        fixture.detectChanges();

        expect(dial()).toBe("+226");
        expect(numberInput().value).toBe("66 09 90 60");
    });

    it("should go back to the shop code when the form is reset", () => {
        pick("226");
        fixture.componentInstance.phone.setValue("");
        fixture.detectChanges();

        expect(dial()).toBe("+242");
    });

    it("should show the country name of the code", () => {
        pick("226");

        expect(el.textContent).toContain("Burkina Faso");
    });

    it("should disable the code and the number when the control is disabled", () => {
        fixture.componentInstance.phone.disable();
        fixture.detectChanges();

        expect(codeButton().disabled).toBe(true);
        expect(numberInput().disabled).toBe(true);
    });
});
