import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";
import { Component, LOCALE_ID, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";

import { lastPeriod, Period } from "../period";
import { PeriodPicker } from "./period-picker";

registerLocaleData(localeFr);

@Component({
    imports: [PeriodPicker],
    template: `<app-period-picker [(period)]="period" />`,
})
class Host {
    period = signal<Period>(lastPeriod(30));
}

describe("PeriodPicker", () => {
    const render = async () => {
        await TestBed.configureTestingModule({
            imports: [Host],
            providers: [{ provide: LOCALE_ID, useValue: "fr" }],
        }).compileComponents();

        const fixture = TestBed.createComponent(Host);
        await fixture.whenStable();
        fixture.detectChanges();
        return { fixture, el: fixture.nativeElement as HTMLElement };
    };

    const pressed = (el: HTMLElement) =>
        el.querySelector('.period[aria-pressed="true"]')!.textContent!.trim();

    it("should mark the chosen period and show its exact dates", async () => {
        const { el } = await render();

        expect(pressed(el)).toBe("30 jours");
        expect(el.querySelector(".summary")!.textContent).toContain("30 jours");
    });

    it("should apply two exact dates, and refuse them in the wrong order", async () => {
        const { fixture, el } = await render();
        const buttons = el.querySelectorAll<HTMLButtonElement>(".period");
        buttons[buttons.length - 1].click();
        fixture.detectChanges();

        expect(pressed(el)).toBe("Dates précises");
        const [from, to] = el.querySelectorAll<HTMLInputElement>('input[type="date"]');

        from.value = "2026-11-01";
        to.value = "2026-11-15";
        to.dispatchEvent(new Event("change"));
        fixture.detectChanges();
        expect(fixture.componentInstance.period()).toEqual({
            from: "2026-11-01",
            to: "2026-11-15",
        });

        from.value = "2026-11-20";
        from.dispatchEvent(new Event("change"));
        fixture.detectChanges();
        expect(el.querySelector('[role="alert"]')!.textContent).toContain("avant");
        // La période gardée reste la dernière valable
        expect(fixture.componentInstance.period()).toEqual({
            from: "2026-11-01",
            to: "2026-11-15",
        });
    });
});
