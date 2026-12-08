import { Component, input } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { Observable, of, throwError } from "rxjs";

import { AdminSpace } from "./admin-space";
import { AuthService } from "../../core/auth/auth.service";
import { Balance } from "../../core/reports/report.model";
import { ReportService } from "../../core/reports/report.service";
import { PageHeader } from "../../layout/page-header/page-header";

// L'en-tête a ses propres dépendances (cloche, profil) : inutiles ici
@Component({ selector: "app-page-header", template: "" })
class PageHeaderStub {
    title = input("");
    subtitle = input("");
}

const balance = (overrides: Partial<Balance> = {}): Balance => ({
    stock: {
        date: "2026-11-21",
        products: 3,
        units: 14,
        purchaseValue: 6000,
        saleValue: 9500,
        potentialProfit: 3500,
        categories: [
            {
                categoryId: 1,
                categoryName: "Boissons",
                products: 3,
                units: 14,
                purchaseValue: 6000,
                saleValue: 9500,
            },
        ],
    },
    period: { from: "2026-11-21", to: "2026-11-21" },
    sales: { count: 2, revenue: 20000, credit: 3000, cost: 12000, grossProfit: 8000 },
    expenses: { total: 3000, count: 1, categories: [{ category: "FOOD", count: 1, total: 3000 }] },
    losses: { count: 0, units: 0, value: 0 },
    netProfit: 5000,
    ...overrides,
});

describe("AdminSpace", () => {
    let fixture: ComponentFixture<AdminSpace>;
    let getBalance: ReturnType<typeof vi.fn>;

    const text = () => (fixture.nativeElement as HTMLElement).textContent ?? "";

    async function render(result: Observable<Balance>) {
        getBalance = vi.fn().mockReturnValue(result);

        await TestBed.configureTestingModule({
            imports: [AdminSpace],
            providers: [
                provideRouter([]),
                { provide: ReportService, useValue: { getBalance } },
                { provide: AuthService, useValue: { isAdmin: () => true, user: () => null } },
            ],
        })
            .overrideComponent(AdminSpace, {
                remove: { imports: [PageHeader] },
                add: { imports: [PageHeaderStub] },
            })
            .compileComponents();

        fixture = TestBed.createComponent(AdminSpace);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    }

    it("should ask for today by default and show the three blocks", async () => {
        await render(of(balance()));

        const query = getBalance.mock.calls[0][0];
        expect(query.date).toBe(query.from);
        expect(query.from).toBe(query.to);

        expect(text()).toContain("Stock actuel");
        expect(text()).toContain("Chiffre d'affaires");
        expect(text()).toContain("Dépenses");
        expect(text()).toContain("Bénéfice net");
    });

    it("should have no hidden details and a single date choice", async () => {
        await render(of(balance()));
        const el: HTMLElement = fixture.nativeElement;

        expect(el.querySelectorAll(".fold, .rows").length).toBe(0);
        expect(el.querySelectorAll("input[type=date]").length).toBe(0);
    });

    it("should list the owner's contributions and withdrawals with their totals since opening", async () => {
        await render(
            of(
                balance({
                    owner: {
                        period: { put: 75000, taken: 30000 },
                        allTime: { put: 90000, taken: 30000 },
                    },
                }),
            ),
        );
        const words = text().replace(/\s/g, "");

        expect(words).toContain("Apports");
        expect(words).toContain("Depuisl'ouverture:90000F75000F");
        expect(words).toContain("Retraits");
        expect(words).toContain("Depuisl'ouverture:30000F30000F");
        expect(text()).toContain("Cet argent ne modifie pas le bénéfice.");
        // L'historique des caisses se consulte depuis le Bilan
        expect(
            (fixture.nativeElement as HTMLElement).querySelector("a[href='/cash/sessions']"),
        ).not.toBeNull();
    });

    it("should not repeat the totals since opening when Tous is chosen", async () => {
        await render(
            of(
                balance({
                    owner: { period: { put: 3000, taken: 0 }, allTime: { put: 3000, taken: 0 } },
                }),
            ),
        );
        fixture.componentInstance.selectPeriod("all");
        fixture.detectChanges();
        await fixture.whenStable();

        expect(text()).not.toContain("Depuis l'ouverture");
    });

    it("should say so in one line when nothing was sold or spent", async () => {
        await render(
            of(
                balance({
                    sales: { count: 0, revenue: 0, credit: 0, cost: 0, grossProfit: 0 },
                    expenses: { total: 0, count: 0, categories: [] },
                    netProfit: 0,
                }),
            ),
        );

        expect(text()).toContain("Aucune vente ni dépense sur cette période.");
        expect(text()).not.toContain("Chiffre d'affaires");
        const net = fixture.nativeElement.querySelector(".net-value") as HTMLElement;
        expect(net.classList.contains("zero")).toBe(true);
    });

    it("should flag stock losses when there are some", async () => {
        await render(of(balance({ losses: { count: 1, units: 2, value: 1200 } })));

        expect(text()).toContain("Pertes de stock");
        expect(text()).toContain("2 articles perdus");
    });

    it("should write a single lost article in the singular", async () => {
        await render(of(balance({ losses: { count: 1, units: 1, value: 500 } })));

        expect(text()).toContain("1 article perdu");
        expect(text()).not.toContain("1 articles");
    });

    it("should hide the losses line when there is no loss", async () => {
        await render(of(balance()));

        expect(text()).not.toContain("Pertes de stock");
    });

    it("should ask for everything when Tous is chosen", async () => {
        await render(of(balance()));

        fixture.componentInstance.selectPeriod("all");
        fixture.detectChanges();
        await fixture.whenStable();

        expect(getBalance.mock.calls.at(-1)![0].from).toBe("2000-01-01");
    });

    it("should show a positive net profit in white on the main card", async () => {
        await render(of(balance()));

        const card = fixture.nativeElement.querySelector(".net") as HTMLElement;
        expect(card.querySelector(".net-value")?.classList.contains("negative")).toBe(false);
    });

    it("should show a negative net profit in red", async () => {
        await render(of(balance({ netProfit: -2500 })));

        const card = fixture.nativeElement.querySelector(".net") as HTMLElement;
        expect(card.querySelector(".net-value")?.classList.contains("negative")).toBe(true);
    });

    it("should reload with a longer range when a period pill is chosen", async () => {
        await render(of(balance()));

        const pills = [...fixture.nativeElement.querySelectorAll(".period")] as HTMLElement[];
        pills.find((p) => p.textContent?.includes("7 jours"))!.click();
        fixture.detectChanges();
        await fixture.whenStable();

        const query = getBalance.mock.calls.at(-1)![0];
        expect(query.from < query.to).toBe(true);
    });

    it("should not call the API while custom dates are wrong", async () => {
        await render(of(balance()));
        const calls = getBalance.mock.calls.length;

        fixture.componentInstance.selectPeriod("custom");
        fixture.componentInstance.applyCustomRange("2026-11-10", "2026-11-01");
        fixture.detectChanges();
        await fixture.whenStable();

        expect(fixture.componentInstance.customError()).toContain("précéder");
        expect(getBalance.mock.calls.length).toBe(calls);
    });

    it("should offer a retry on error", async () => {
        await render(throwError(() => new Error("boom")));

        expect(text()).toContain("Impossible de charger le bilan");
        expect(text()).toContain("Réessayer");
    });
});
