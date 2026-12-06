import { ComponentFixture, TestBed } from "@angular/core/testing";
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from "@angular/router";
import { signal } from "@angular/core";
import { of } from "rxjs";

import { ReceiveOrder } from "./receive-order";
import { AuthService } from "../../../core/auth/auth.service";
import { PurchaseOrder } from "../../../core/stock/purchase-order.model";
import { PurchaseOrderService } from "../../../core/stock/purchase-order.service";

const order = (admin: boolean, over: Partial<PurchaseOrder> = {}): PurchaseOrder =>
    ({
        id: 3,
        status: "PARTIAL",
        supplier_name: "Ets Ouédraogo",
        items: [
            {
                id: 1,
                product_id: 5,
                product_name: "Savon",
                unit: "PIECE",
                quantity: 10,
                received_quantity: 4,
                ...(admin ? { unit_price: 500 } : {}),
            },
        ],
        costs: [],
        ...over,
    }) as PurchaseOrder;

describe("ReceiveOrder", () => {
    let fixture: ComponentFixture<ReceiveOrder>;
    let el: HTMLElement;
    let receiveOrder: ReturnType<typeof vi.fn>;
    let navigate: ReturnType<typeof vi.spyOn>;

    async function render(admin: boolean, data = order(admin)) {
        receiveOrder = vi.fn(() => of({}));
        await TestBed.configureTestingModule({
            imports: [ReceiveOrder],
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
                {
                    provide: PurchaseOrderService,
                    useValue: { getOrder: () => of(data), receiveOrder },
                },
            ],
        }).compileComponents();
        navigate = vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);
        fixture = TestBed.createComponent(ReceiveOrder);
        await fixture.whenStable();
        el = fixture.nativeElement as HTMLElement;
    }

    async function showLines() {
        el.querySelectorAll<HTMLButtonElement>(".choice-btn")[1].click();
        fixture.detectChanges();
        await fixture.whenStable();
    }

    const save = () => el.querySelector<HTMLButtonElement>(".bar .btn-primary")!;

    it("should prefill what is still expected and send it with the price for the admin", async () => {
        await render(true);
        await showLines();
        expect(el.querySelector<HTMLInputElement>(".stepper input")!.value).toBe("6");
        save().click();

        expect(receiveOrder).toHaveBeenCalledWith(3, {
            finish: false,
            lines: [{ productId: 5, quantity: 6, unitPrice: 500 }],
        });
        expect(navigate).toHaveBeenCalledWith(["/purchase-orders", 3], { replaceUrl: true });
    });

    it("should let the employee receive without any price", async () => {
        await render(false);

        expect(el.querySelector(".price")).toBeNull();
        expect(el.textContent).not.toContain("Valeur reçue");
        save().click();

        expect(receiveOrder).toHaveBeenCalledWith(3, {
            finish: false,
            lines: [{ productId: 5, quantity: 6 }],
        });
    });

    it("should lower the quantity with the minus button and refuse more than expected", async () => {
        await render(false);
        await showLines();
        const input = el.querySelector<HTMLInputElement>(".stepper input")!;

        el.querySelector<HTMLButtonElement>('button[aria-label="Une de moins"]')!.click();
        await fixture.whenStable();
        expect(input.value).toBe("5");

        input.value = "50";
        input.dispatchEvent(new Event("change"));
        await fixture.whenStable();
        expect(input.value).toBe("5");
    });

    it("should refuse saving when nothing arrives, unless the order is finished", async () => {
        await render(false);
        await showLines();
        const input = el.querySelector<HTMLInputElement>(".stepper input")!;
        input.value = "0";
        input.dispatchEvent(new Event("change"));
        await fixture.whenStable();
        expect(save().disabled).toBe(true);

        el.querySelector<HTMLInputElement>(".finish input")!.click();
        await fixture.whenStable();
        expect(save().disabled).toBe(false);
    });

    it("should not allow finishing an order when nothing has arrived yet", async () => {
        const data = order(false);
        data.items[0].received_quantity = 0;
        await render(false, data);
        await showLines();
        const input = el.querySelector<HTMLInputElement>(".stepper input")!;
        input.value = "0";
        input.dispatchEvent(new Event("change"));
        el.querySelector<HTMLInputElement>(".finish input")!.click();
        await fixture.whenStable();
        expect(save().disabled).toBe(true);
    });

    it("should say a closed order expects nothing", async () => {
        await render(true, order(true, { status: "RECEIVED" }));

        expect(el.textContent).toContain("n'attend plus de marchandise");
        expect(el.querySelector(".bar .btn-primary")).toBeNull();
    });
});
