import { ComponentFixture, TestBed } from "@angular/core/testing";
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from "@angular/router";
import { of, throwError } from "rxjs";

import { NewPurchaseOrder } from "./new-purchase-order";
import { Product } from "../../../core/stock/product.model";
import { ProductService } from "../../../core/stock/product.service";
import { PurchaseOrderService } from "../../../core/stock/purchase-order.service";
import { SupplierService } from "../../../core/stock/supplier.service";

const product = (over: Partial<Product>) =>
    ({
        id: 5,
        name: "Bazin riche bleu",
        unit: "PIECE",
        purchase_size: 1,
        purchase_price: 2000,
        ...over,
    }) as Product;

describe("NewPurchaseOrder", () => {
    let fixture: ComponentFixture<NewPurchaseOrder>;
    let el: HTMLElement;
    let createOrder: ReturnType<typeof vi.fn>;

    async function render(query: Record<string, string>, create = of({ id: 9 })) {
        createOrder = vi.fn(() => create);

        await TestBed.configureTestingModule({
            imports: [NewPurchaseOrder],
            providers: [
                provideRouter([]),
                {
                    provide: ActivatedRoute,
                    useValue: { snapshot: { queryParamMap: convertToParamMap(query) } },
                },
                { provide: PurchaseOrderService, useValue: { createOrder } },
                {
                    provide: ProductService,
                    useValue: {
                        getProduct: (id: number) => of(product({ id, name: `Produit ${id}` })),
                        getProducts: () => of({ data: [], total: 0 }),
                    },
                },
                {
                    provide: SupplierService,
                    useValue: { getSuppliers: () => of([{ id: 4, name: "Ets Ouédraogo" }]) },
                },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(NewPurchaseOrder);
        await fixture.whenStable();
        el = fixture.nativeElement as HTMLElement;
        return el;
    }

    it("should prefill the products, quantities, prices and supplier from the link", async () => {
        await render({ supplierId: "4", items: "5:12,7:3" });

        const names = [...el.querySelectorAll(".line-text strong")].map((n) => n.textContent);
        expect(names).toEqual(["Produit 5", "Produit 7"]);
        const quantities = [...el.querySelectorAll<HTMLInputElement>("li input")]
            .filter((i) => i.getAttribute("aria-label")?.startsWith("Quantité"))
            .map((i) => i.value);
        expect(quantities).toEqual(["12", "3"]);
        expect(el.querySelector<HTMLSelectElement>("select")!.value).toBe("4");
        expect(el.querySelector(".summary .amount")?.textContent).toContain("30");
    });

    it("should send the order and open it", async () => {
        await render({ supplierId: "4", items: "5:12" });
        const navigate = vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);

        el.querySelector<HTMLButtonElement>(".summary .btn-primary")!.click();

        expect(createOrder).toHaveBeenCalledWith({
            supplierId: 4,
            note: null,
            items: [{ productId: 5, quantity: 12, unitPrice: 2000 }],
        });
        expect(navigate).toHaveBeenCalledWith(["/purchase-orders", 9], { replaceUrl: true });
    });

    it("should block saving while a price is missing", async () => {
        await render({ items: "5:2" });
        const price = el.querySelector<HTMLInputElement>('input[aria-label^="Prix"]')!;
        price.value = "";
        price.dispatchEvent(new Event("input"));
        await fixture.whenStable();

        expect(el.querySelector<HTMLButtonElement>(".summary .btn-primary")!.disabled).toBe(true);
    });

    it("should show the API message when the order is refused", async () => {
        await render(
            { items: "5:2" },
            throwError(() => ({ error: { message: "Fournisseur inexistant." } })) as never,
        );

        el.querySelector<HTMLButtonElement>(".summary .btn-primary")!.click();
        await fixture.whenStable();

        expect(el.querySelector(".alert-error")?.textContent).toContain("Fournisseur inexistant.");
    });
});
