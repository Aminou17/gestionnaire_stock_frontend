import { Component, viewChild } from "@angular/core";
import { TestBed } from "@angular/core/testing";

import { PayChoice, PayDialog } from "./pay-dialog";

@Component({
    imports: [PayDialog],
    template: `<app-pay-dialog title="Encaisser" [due]="due" (confirmed)="choices.push($event)" />`,
})
class Host {
    due = 12000;
    choices: PayChoice[] = [];
    dialog = viewChild.required(PayDialog);
}

describe("PayDialog", () => {
    let host: Host;
    let el: HTMLElement;

    let render: () => void;

    beforeEach(() => {
        // Jsdom ne connaît pas showModal : on imite l'ouverture et la fermeture
        HTMLDialogElement.prototype.showModal = function () {
            this.setAttribute("open", "");
        };
        HTMLDialogElement.prototype.close = function () {
            this.removeAttribute("open");
            this.dispatchEvent(new Event("close"));
        };

        const fixture = TestBed.createComponent(Host);
        fixture.detectChanges();
        render = () => fixture.detectChanges();
        host = fixture.componentInstance;
        el = fixture.nativeElement;
        host.dialog().open();
        fixture.detectChanges();
    });

    it("should start with the whole balance in cash", () => {
        expect(host.dialog().amount()).toBe(12000);
        expect(host.dialog().method()).toBe("CASH");
    });

    it("should offer only the notes below the balance", () => {
        expect(host.dialog().quickAmounts()).toEqual([2000, 5000, 10000]);
        expect(el.querySelectorAll(".chip").length).toBe(3);
        expect(el.textContent).not.toContain("Solde");
        expect(el.textContent).not.toContain("Montant reçu");
    });

    it("should emit the choice when the amount is valid", () => {
        host.dialog().amount.set(5000);
        host.dialog().submit();

        expect(host.choices).toEqual([{ method: "CASH", amount: 5000, received: 5000 }]);
    });

    it("espèces au-dessus du reste : affiche la monnaie et n'encaisse que le reste", () => {
        host.dialog().amount.set(15000);
        render();
        expect(el.querySelector(".change")!.textContent).toContain("Monnaie à rendre");
        expect(host.dialog().change()).toBe(3000);

        host.dialog().submit();

        expect(host.choices).toEqual([{ method: "CASH", amount: 12000, received: 15000 }]);
    });

    it("should refuse an amount above the balance by Mobile Money", () => {
        host.dialog().method.set("MOBILE_MONEY");
        host.dialog().amount.set(12001);
        host.dialog().submit();

        expect(host.choices.length).toBe(0);
        expect(host.dialog().formError()).toContain("12000");
    });
});
