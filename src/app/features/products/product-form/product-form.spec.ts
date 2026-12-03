import { ComponentFixture, TestBed } from "@angular/core/testing";
import { HttpErrorResponse } from "@angular/common/http";
import { Router } from "@angular/router";
import { of, throwError } from "rxjs";

import { ProductForm } from "./product-form";
import { CategoryService } from "../../../core/stock/category.service";
import { ProductService } from "../../../core/stock/product.service";
import { StockSettingsService } from "../../../core/stock/stock-settings.service";
import { SupplierService } from "../../../core/stock/supplier.service";

describe("ProductForm", () => {
    let fixture: ComponentFixture<ProductForm>;
    let component: ProductForm;
    let el: HTMLElement;
    let createProduct: ReturnType<typeof vi.fn>;
    let updateProduct: ReturnType<typeof vi.fn>;
    let setImage: ReturnType<typeof vi.fn>;
    let createSupplier: ReturnType<typeof vi.fn>;
    let createCategory: ReturnType<typeof vi.fn>;
    let navigate: ReturnType<typeof vi.fn>;

    beforeEach(async () => {
        navigate = vi.fn();
        createProduct = vi.fn(() => of({}));
        updateProduct = vi.fn(() => of({}));
        setImage = vi.fn(() => of({ id: 21, image: null }));
        createSupplier = vi.fn(() => of({ id: 9, name: "Tissus du Faso", is_active: true }));
        createCategory = vi.fn(() =>
            of({
                id: 12,
                name: "Wax",
                description: "Pagnes wax",
                is_active: true,
                product_count: 0,
            }),
        );
        // Jsdom ne gère pas encore <dialog>
        HTMLDialogElement.prototype.showModal = vi.fn();
        HTMLDialogElement.prototype.close = vi.fn();

        await TestBed.configureTestingModule({
            imports: [ProductForm],
            providers: [
                { provide: Router, useValue: { navigate, url: "/products" } },
                {
                    provide: ProductService,
                    useValue: {
                        createProduct,
                        updateProduct,
                        setImage,
                        getProduct: () =>
                            of({
                                id: 7,
                                name: "Savon",
                                category_id: 1,
                                supplier_id: 2,
                                purchase_price: 600,
                                sale_price: 1000,
                                pricing_mode: "FIXED",
                                max_discount: 0,
                                min_stock: 8,
                            }),
                    },
                },
                {
                    provide: CategoryService,
                    useValue: {
                        getCategories: () => of([{ id: 1, name: "Tissus", is_active: true }]),
                        createCategory,
                    },
                },
                {
                    provide: SupplierService,
                    useValue: {
                        getSuppliers: () => of([{ id: 2, name: "Distri Bobo", is_active: true }]),
                        createSupplier,
                    },
                },
                {
                    provide: StockSettingsService,
                    useValue: { getSettings: () => of({ id: 1, min_stock: 5 }) },
                },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(ProductForm);
        component = fixture.componentInstance;
        el = fixture.nativeElement;
        await fixture.whenStable();
    });

    const fill = (
        pricingMode: "FIXED" | "NEGOTIABLE",
        maxDiscount: number | null,
        minStock: number | null = null,
    ) =>
        component.form.setValue({
            name: " Pagne wax ",
            unit: "PIECE",
            saleStep: 1,
            purchaseSize: 1,
            categoryId: 1,
            supplierId: 2,
            purchasePrice: 9000,
            salePrice: 15000,
            pricingMode,
            maxDiscount,
            quantity: null,
            minStock,
            barcode: " 6111245781234 ",
        });

    it("should send the photo and its thumbnail once the product is created", () => {
        createProduct.mockReturnValue(of({ id: 21 }));
        component.openNew();
        fill("FIXED", null);
        component.photo.set({
            image: "data:image/png;base64,AAAA",
            thumb: "data:image/png;base64,BB",
        });
        component.submit();

        expect(setImage).toHaveBeenCalledWith(
            21,
            "data:image/png;base64,AAAA",
            "data:image/png;base64,BB",
        );
    });

    it("should not touch the photo when it was not changed", () => {
        createProduct.mockReturnValue(of({ id: 21 }));
        component.openNew();
        fill("FIXED", null);
        component.submit();

        expect(setImage).not.toHaveBeenCalled();
    });

    it("should send a discount of 0 for a fixed price", () => {
        component.openNew();
        fill("FIXED", null);
        component.submit();

        expect(createProduct).toHaveBeenCalledWith(
            expect.objectContaining({ name: "Pagne wax", pricingMode: "FIXED", maxDiscount: 0 }),
        );
    });

    it("should show the margin and the price range of a negotiable product", async () => {
        component.openNew();
        component.moreOpen.set(true);
        fill("NEGOTIABLE", 1500);
        await fixture.whenStable();

        const text = el.textContent!.replace(/\s+/g, " ");
        expect(text).toMatch(/Marge\s*6 000 F \(40 %\)/);
        expect(text).toContain("entre 13 500 F et 15 000 F");
    });

    it("should refuse a negotiable product without a discount", () => {
        component.openNew();
        fill("NEGOTIABLE", null);
        component.submit();

        expect(createProduct).not.toHaveBeenCalled();
    });

    it("should refuse a discount above the sale price", () => {
        component.openNew();
        fill("NEGOTIABLE", 20000);
        component.submit();

        expect(component.form.hasError("discountTooHigh")).toBe(true);
        expect(createProduct).not.toHaveBeenCalled();
    });

    it("should send no threshold when left empty, so the default one applies", async () => {
        component.openNew();
        component.moreOpen.set(true);
        await fixture.whenStable();
        expect(
            el.querySelector<HTMLInputElement>("input[formControlName=minStock]")?.placeholder,
        ).toBe("Par défaut : 5");

        fill("FIXED", null, null);
        component.submit();

        expect(createProduct).toHaveBeenCalledWith(expect.objectContaining({ minStock: null }));
        // Le code-barres part sans espaces autour
        expect(createProduct).toHaveBeenCalledWith(
            expect.objectContaining({ barcode: "6111245781234" }),
        );
    });

    async function pick(control: "categoryId" | "supplierId", value: number) {
        component.form.controls[control].setValue(value);
        await fixture.whenStable();
    }

    it("should open the supplier form from the list and select the new supplier", async () => {
        component.openNew();
        await fixture.whenStable();

        component.openSupplierForm();
        expect(component.addingSupplier()).toBe(true);
        // "+ Créer" n'est jamais gardé comme choix
        expect(component.form.controls.supplierId.value).toBe(0);

        component.supplierForm.setValue({ name: " Tissus du Faso ", telephone: "" });
        component.addSupplier();
        await fixture.whenStable();

        expect(createSupplier).toHaveBeenCalledWith({ name: "Tissus du Faso", telephone: null });
        expect(component.form.controls.supplierId.value).toBe(9);
        expect(component.supplierList().map((s) => s.name)).toContain("Tissus du Faso");
        expect(component.addingSupplier()).toBe(false);
        expect(createProduct).not.toHaveBeenCalled();
    });

    it("should not create a supplier without a name", async () => {
        component.openNew();
        component.openSupplierForm();
        component.addSupplier();

        expect(createSupplier).not.toHaveBeenCalled();
    });

    it("should keep the previous category when the new category form is cancelled", async () => {
        component.openNew();
        await pick("categoryId", 1);
        component.openCategoryForm();

        expect(component.addingCategory()).toBe(true);
        expect(component.form.controls.categoryId.value).toBe(1);

        component.cancelCategory();
        expect(component.addingCategory()).toBe(false);
        expect(component.form.controls.categoryId.value).toBe(1);
    });

    it("should create a category with its description and select it", async () => {
        component.openNew();
        await fixture.whenStable();
        component.openCategoryForm();

        component.categoryForm.setValue({ name: " Wax ", description: "  Pagnes wax  " });
        component.addCategory();
        await fixture.whenStable();

        expect(createCategory).toHaveBeenCalledWith("Wax", "Pagnes wax");
        expect(component.form.controls.categoryId.value).toBe(12);
        expect(component.activeCategories().map((c) => c.name)).toContain("Wax");
    });

    it("should load and save the product threshold when editing", () => {
        component.openEdit(7);
        expect(component.form.controls.minStock.value).toBe(8);

        component.form.controls.minStock.setValue(12);
        component.submit();

        expect(updateProduct).toHaveBeenCalledWith(7, expect.objectContaining({ minStock: 12 }));
    });

    it("should keep the optional fields folded for a first product, and unfold them on demand", async () => {
        component.openNew();
        await fixture.whenStable();

        // La photo est en haut du formulaire, le reste du facultatif est replié
        expect(el.querySelector(".photo-box")).not.toBeNull();
        expect(el.querySelector("#product-barcode")).toBeNull();
        expect(el.querySelector("#supplier")).toBeNull();
        expect(el.querySelector("#mode-label")).toBeNull();

        el.querySelector<HTMLButtonElement>(".more-toggle")!.click();
        await fixture.whenStable();

        expect(el.querySelector("#product-barcode")).not.toBeNull();
        expect(el.querySelector("#supplier")).not.toBeNull();
        expect(el.querySelector("#mode-label")).not.toBeNull();
    });

    it("should send the starting quantity of a new product, 0 when left empty", () => {
        component.openNew();
        fill("FIXED", null);
        component.submit();
        expect(createProduct).toHaveBeenLastCalledWith(expect.objectContaining({ quantity: 0 }));

        fill("FIXED", null);
        component.form.controls.quantity.setValue(24);
        component.submit();
        expect(createProduct).toHaveBeenLastCalledWith(expect.objectContaining({ quantity: 24 }));
    });

    it("should send per-meter prices for a product sold by 3 m and bought by rolls of 25 m", () => {
        component.openNew();
        fill("FIXED", null);
        component.form.patchValue({
            unit: "METER",
            saleStep: 3,
            purchaseSize: 25,
            purchasePrice: 50000,
            salePrice: 10000,
            quantity: 100,
        });
        expect(component.margin()?.amount).toBe(4000);
        component.submit();

        expect(createProduct).toHaveBeenLastCalledWith(
            expect.objectContaining({
                unit: "METER",
                saleStep: 3,
                purchaseSize: 25,
                purchasePrice: 2000,
                salePrice: 3333.333333,
                quantity: 100,
            }),
        );
    });

    it("should accept a decimal stock for a measured product only", () => {
        component.openNew();
        fill("FIXED", null);
        component.form.controls.quantity.setValue(2.5);
        expect(component.form.controls.quantity.invalid).toBe(true);

        component.form.controls.unit.setValue("KG");
        expect(component.form.controls.quantity.valid).toBe(true);
    });

    it("should refuse a negative or decimal starting quantity", () => {
        component.openNew();
        fill("FIXED", null);
        component.form.controls.quantity.setValue(-2);
        component.submit();
        expect(createProduct).not.toHaveBeenCalled();

        component.form.controls.quantity.setValue(2.5);
        component.submit();
        expect(createProduct).not.toHaveBeenCalled();
    });

    it("should not ask for a quantity when editing a product, the stock moves by entries", async () => {
        component.openEdit(7);
        await fixture.whenStable();
        expect(el.querySelector("input[formControlName=quantity]")).toBeNull();

        component.submit();
        expect(updateProduct).toHaveBeenCalledWith(
            7,
            expect.not.objectContaining({ quantity: expect.anything() }),
        );
    });

    it("should show an error under the name when another product already has it", async () => {
        createProduct.mockReturnValue(
            throwError(
                () =>
                    new HttpErrorResponse({
                        status: 409,
                        error: {
                            message: "Un produit porte déjà ce nom.",
                            code: "PRODUCT_NAME_TAKEN",
                            existing: { id: 42, name: "Pagne wax" },
                        },
                    }),
            ),
        );
        component.openNew();
        fill("FIXED", null);
        component.submit();
        await fixture.whenStable();

        expect(component.nameTaken()).toBe(true);
        expect(el.querySelector(".name-field .field-error")?.textContent).toContain(
            "existe déjà",
        );
        // Un bouton propose d'ajouter du stock au produit existant
        const link = el.querySelector<HTMLButtonElement>(".existing-link")!;
        expect(link.textContent).toContain("Ajouter du stock à ce produit");
        link.click();
        expect(navigate).toHaveBeenCalledWith(
            ["/stock-entries/new"],
            expect.objectContaining({ queryParams: { productId: 42 } }),
        );
        // Le message n'est pas répété en haut du formulaire
        expect(component.error()).toBeNull();

        component.form.controls.name.setValue("Pagne wax 2");
        expect(component.nameTaken()).toBe(false);
    });
});
