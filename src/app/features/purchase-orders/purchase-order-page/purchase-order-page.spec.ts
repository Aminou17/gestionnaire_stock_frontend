import { ComponentFixture, TestBed } from "@angular/core/testing";
import { ActivatedRoute, convertToParamMap, provideRouter } from "@angular/router";
import { signal } from "@angular/core";
import { of } from "rxjs";

import { PurchaseOrderPage } from "./purchase-order-page";
import { AuthService } from "../../../core/auth/auth.service";
import { PurchaseOrder } from "../../../core/stock/purchase-order.model";
import { PurchaseOrderService } from "../../../core/stock/purchase-order.service";

const order = (over: Partial<PurchaseOrder> = {}): PurchaseOrder =>
    ({
        id: 3,
        status: "PARTIAL",
        supplier_name: "Ets Ouédraogo",
        items: [],
        costs: [],
        ...over,
    }) as PurchaseOrder;

describe("PurchaseOrderPage costs", () => {
    // Jsdom ne connaît pas showModal : on imite l'ouverture et la fermeture
    beforeEach(() => {
        HTMLDialogElement.prototype.showModal = function () {
            this.setAttribute("open", "");
        };
        HTMLDialogElement.prototype.close = function () {
            this.removeAttribute("open");
            this.dispatchEvent(new Event("close"));
        };
    });

    let fixture: ComponentFixture<PurchaseOrderPage>;
    let el: HTMLElement;
    let addCost: ReturnType<typeof vi.fn>;

    async function render(admin: boolean, data = order()) {
        addCost = vi.fn(() => of({}));
        await TestBed.configureTestingModule({
            imports: [PurchaseOrderPage],
            providers: [
                provideRouter([]),
                {
                    provide: ActivatedRoute,
                    useValue: { paramMap: of(convertToParamMap({ id: "3" })) },
                },
                {
                    provide: AuthService,
                    useValue: {
                        isAdmin: signal(admin),
                        isOwner: signal(false),
                        user: signal({ id: 1, name: "Yabre Moussa", email: "y@test.com" }),
                    },
                },
                { provide: PurchaseOrderService, useValue: { getOrder: () => of(data), addCost } },
            ],
        }).compileComponents();
        fixture = TestBed.createComponent(PurchaseOrderPage);
        await fixture.whenStable();
        el = fixture.nativeElement as HTMLElement;
    }

    const button = (text: string) =>
        [...el.querySelectorAll<HTMLButtonElement>("button")].find((b) =>
            b.textContent?.includes(text),
        );

    it("should add a cost paid from the cash register by default", async () => {
        await render(true);
        button("Ajouter un frais")!.click();
        await fixture.whenStable();
        expect(button("Avec l'argent de la caisse")!.getAttribute("aria-pressed")).toBe("true");

        button("Douane")!.click();
        const amount = el.querySelector<HTMLInputElement>("input[appAmountInput]")!;
        amount.value = "12500";
        amount.dispatchEvent(new Event("input"));
        await fixture.whenStable();
        el.querySelector<HTMLFormElement>("form")!.dispatchEvent(new Event("submit"));

        expect(addCost).toHaveBeenCalledWith(3, {
            kind: "CUSTOMS",
            amount: 12500,
            paidFromCash: true,
        });
    });

    it("should record a cost paid from the owner's pocket, outside the drawer", async () => {
        await render(true);
        button("Ajouter un frais")!.click();
        await fixture.whenStable();
        button("De ma poche")!.click();
        const amount = el.querySelector<HTMLInputElement>("input[appAmountInput]")!;
        amount.value = "5000";
        amount.dispatchEvent(new Event("input"));
        await fixture.whenStable();
        el.querySelector<HTMLFormElement>("form")!.dispatchEvent(new Event("submit"));

        expect(addCost).toHaveBeenCalledWith(3, {
            kind: "TRANSPORT",
            amount: 5000,
            paidFromCash: false,
        });
    });

    it("should not send a cost without an amount", async () => {
        await render(true);
        button("Ajouter un frais")!.click();
        await fixture.whenStable();

        expect(button("Ajouter le frais")!.disabled).toBe(true);
    });

    it("should still allow a cost on a received order, but not on a cancelled one", async () => {
        await render(true, order({ status: "RECEIVED" }));
        expect(button("Ajouter un frais")).toBeDefined();
        TestBed.resetTestingModule();

        await render(true, order({ status: "CANCELLED" }));
        expect(button("Ajouter un frais")).toBeUndefined();
    });

    it("should not offer costs to an employee", async () => {
        await render(false);
        expect(button("Ajouter un frais")).toBeUndefined();
    });

    it("should offer to cancel only a pending order without costs", async () => {
        await render(true, order({ status: "PENDING" }));
        expect(button("Annuler la commande")).toBeDefined();
        TestBed.resetTestingModule();

        await render(true, order({ status: "PARTIAL" }));
        expect(button("Annuler la commande")).toBeUndefined();
        TestBed.resetTestingModule();

        await render(
            true,
            order({
                status: "PENDING",
                costs: [{ id: 1, kind: "TRANSPORT", amount: 500 } as never],
            }),
        );
        expect(button("Annuler la commande")).toBeUndefined();
        TestBed.resetTestingModule();

        await render(false, order({ status: "PENDING" }));
        expect(button("Annuler la commande")).toBeUndefined();
    });
});
