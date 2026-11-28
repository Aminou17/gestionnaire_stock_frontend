import { TestBed } from "@angular/core/testing";
import { Router, provideRouter } from "@angular/router";
import { of, throwError } from "rxjs";
import { HttpErrorResponse } from "@angular/common/http";

import { KeepShopDialog, describeAdditions } from "./keep-shop-dialog";
import { AuthService } from "../../../core/auth/auth.service";
import { DemoService } from "../../../core/demo/demo.service";

describe("KeepShopDialog", () => {
    let keep: ReturnType<typeof vi.fn>;
    let endSession: ReturnType<typeof vi.fn>;

    beforeAll(() => {
        // jsdom ne connaît pas encore les fenêtres modales
        HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
            this.open = true;
        };
        HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
            this.open = false;
        };
    });

    async function render(
        result = of({ verificationRequired: true as const, email: "fatou@exemple-boutique.test" }),
    ) {
        keep = vi.fn(() => result);
        endSession = vi.fn();

        await TestBed.configureTestingModule({
            imports: [KeepShopDialog],
            providers: [
                provideRouter([]),
                { provide: AuthService, useValue: { endSession } },
                {
                    provide: DemoService,
                    useValue: {
                        keep,
                        info: () =>
                            of({
                                expiresAt: "",
                                additions: {
                                    products: 2,
                                    customers: 1,
                                    categories: 0,
                                    suppliers: 0,
                                },
                            }),
                    },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(KeepShopDialog);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        return fixture;
    }

    function fill(fixture: Awaited<ReturnType<typeof render>>) {
        fixture.componentInstance.form.setValue({
            shopName: " Chez Fatou ",
            adminName: "Fatou Ouédraogo",
            phone: "+226 70 12 34 56",
            email: "Fatou@Exemple-Boutique.test",
            password: "Boutique-2026!",
        });
    }

    it("should describe what the visitor added", () => {
        expect(describeAdditions({ products: 2, customers: 1, categories: 0, suppliers: 0 })).toBe(
            "2 produits avec leur stock, 1 client",
        );
        expect(describeAdditions({ products: 1, customers: 0, categories: 0, suppliers: 0 })).toBe(
            "1 produit avec son stock",
        );
        // Sans produit, pas de stock à annoncer
        expect(describeAdditions({ products: 0, customers: 3, categories: 0, suppliers: 0 })).toBe(
            "3 clients",
        );
        expect(
            describeAdditions({ products: 0, customers: 0, categories: 0, suppliers: 0 }),
        ).toBeNull();
    });

    it("should offer both choices, keeping the additions by default", async () => {
        const fixture = await render();
        const el = fixture.nativeElement as HTMLElement;

        expect(el.querySelector(".choice.active")!.textContent).toContain("Garder mes ajouts");
        expect(el.textContent).toContain("2 produits avec leur stock, 1 client");
        expect(el.textContent).toContain("Repartir de zéro");
    });

    it("should not send an empty form", async () => {
        const fixture = await render();

        fixture.componentInstance.submit();
        fixture.detectChanges();

        expect(keep).not.toHaveBeenCalled();
        expect(
            (fixture.nativeElement as HTMLElement).querySelectorAll("[role=alert]").length,
        ).toBeGreaterThan(0);
    });

    it("should keep the shop, close the demo session and ask for the e-mail code", async () => {
        const fixture = await render();
        const navigate = vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);
        fill(fixture);
        fixture.componentInstance.keepAdditions.set(false);

        fixture.componentInstance.submit();

        expect(keep).toHaveBeenCalledWith(
            expect.objectContaining({
                shopName: "Chez Fatou",
                email: "fatou@exemple-boutique.test",
                keepAdditions: false,
                country: "Burkina Faso",
            }),
        );
        expect(endSession).toHaveBeenCalled();
        expect(navigate).toHaveBeenCalledWith(["/verify-email"], {
            queryParams: { email: "fatou@exemple-boutique.test" },
        });
    });

    it("should show the API refusal", async () => {
        const fixture = await render(
            throwError(
                () =>
                    new HttpErrorResponse({
                        status: 409,
                        error: { message: "Cet email est déjà utilisé." },
                    }),
            ),
        );
        fill(fixture);

        fixture.componentInstance.submit();
        fixture.detectChanges();

        expect(
            (fixture.nativeElement as HTMLElement).querySelector(".alert-error")!.textContent,
        ).toContain("déjà utilisé");
        expect(endSession).not.toHaveBeenCalled();
    });
});
