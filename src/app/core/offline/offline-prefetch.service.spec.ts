import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";

import { AuthService } from "../auth/auth.service";
import { NetworkService } from "./network.service";
import { OfflinePrefetchService } from "./offline-prefetch.service";

describe("OfflinePrefetchService", () => {
    let httpMock: HttpTestingController;
    let remembered: boolean;
    let owner: boolean;
    let online: boolean;
    let admin: boolean;

    function setup() {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: AuthService,
                    useValue: {
                        user: () => ({ id: 4 }),
                        isOwner: () => owner,
                        isAdmin: () => admin,
                        isRemembered: () => remembered,
                    },
                },
                { provide: NetworkService, useValue: { online: () => online } },
            ],
        });
        httpMock = TestBed.inject(HttpTestingController);
        return TestBed.inject(OfflinePrefetchService);
    }

    const asked = () => httpMock.match(() => true).map((req) => req.request.urlWithParams);

    beforeEach(() => {
        localStorage.clear();
        remembered = true;
        owner = false;
        online = true;
        admin = false;
    });

    it("should ask for the first view of products, customers and sales", () => {
        setup().run();

        const urls = asked();
        expect(urls).toContain("/api/products?search=&page=1&limit=25&includeSummary=true");
        expect(urls).toContain("/api/categories");
        expect(urls).toContain("/api/customers?page=1&limit=25");
        expect(urls).toContain("/api/customers?unpaid=true&sort=due&page=1&limit=25");
        expect(urls.some((url) => url.startsWith("/api/sales?"))).toBe(true);
    });

    it("should ask for today's cash register, then its movements", () => {
        setup().run();

        httpMock.expectOne("/api/dashboard/summary").flush({ cash: { id: 9 } });

        expect(asked()).toContain("/api/cash_sessions/9");
    });

    it("should ask for this month's expenses and today's balance for the admin only", () => {
        admin = true;
        setup().run();

        const urls = asked();
        expect(urls.some((url) => url.startsWith("/api/cash_movements/expenses/summary?"))).toBe(
            true,
        );
        expect(urls.some((url) => url.startsWith("/api/cash_movements?"))).toBe(true);
        expect(urls.some((url) => url.startsWith("/api/reports/balance?"))).toBe(true);
    });

    it("should not ask for expenses or the balance for an employee", () => {
        setup().run();

        const urls = asked();
        expect(urls.some((url) => url.includes("cash_movements"))).toBe(false);
        expect(urls.some((url) => url.includes("reports"))).toBe(false);
    });

    it("should follow the page size chosen on the list", () => {
        localStorage.setItem("page-size-products", "50");
        setup().run();

        expect(asked()).toContain("/api/products?search=&page=1&limit=50&includeSummary=true");
    });

    it("should not ask again right away", () => {
        const service = setup();
        service.run();
        asked();
        service.run();

        expect(asked()).toEqual([]);
    });

    it.each([
        ["without a remembered session", () => (remembered = false)],
        ["for the owner", () => (owner = true)],
        ["without internet", () => (online = false)],
    ])("should ask for nothing %s", (_, arrange) => {
        arrange();
        setup().run();

        expect(asked()).toEqual([]);
    });
});
