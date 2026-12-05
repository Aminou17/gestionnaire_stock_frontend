import { TestBed } from "@angular/core/testing";
import {
    HttpClient,
    HttpErrorResponse,
    HttpParams,
    HttpRequest,
    HttpResponse,
    provideHttpClient,
    withInterceptors,
} from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { Router, provideRouter } from "@angular/router";
import { firstValueFrom } from "rxjs";

import { AuthService } from "../auth/auth.service";
import { COPY_HEADER, offlineCopyInterceptor } from "./offline-copy.interceptor";
import {
    MAX_COPIES,
    OfflineCopiesService,
    clearCopies,
    copyKey,
    isReadable,
    readCopy,
    saveCopy,
} from "./offline-copies";

const get = (url: string, params: Record<string, string> = {}) =>
    new HttpRequest("GET", url, null, { params: new HttpParams({ fromObject: params }) });

// Les écritures sont asynchrones : on laisse la file se vider
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("isReadable", () => {
    it("garde les pages de consultation", () => {
        for (const url of [
            "/api/products",
            "/api/products/12",
            "/api/customers",
            "/api/customers/4",
            "/api/customers/4/sales",
            "/api/customers/4/payments",
            "/api/sales",
            "/api/sales/31",
            "/api/shop-settings",
            "/api/dashboard/summary",
            "/api/cash_sessions/4",
            "/api/low-stock-alerts",
            "/api/cash_movements",
            "/api/cash_movements/9",
            "/api/cash_movements/expenses/summary",
            "/api/reports/balance",
            "/api/suppliers/2",
            "/api/stock_entries",
            "/api/stock_movements",
            "/api/inventories/5",
            "/api/categories/3",
        ]) {
            expect(isReadable(get(url)), url).toBe(true);
        }
    });

    it("ne garde jamais l'audit, les employés, les réglages ni les exports", () => {
        for (const url of [
            "/api/reports/summary",
            "/api/audit-logs",
            "/api/users",
            "/api/shop-settings/pricing",
            "/api/products/export",
            "/api/sales/export",
            "/api/cash_sessions",
            "/api/cash_sessions/export",
            "/api/dashboard/daily-sales",
            "/api/low-stock-alerts/rotation",
            "/api/cash_movements/expenses/export",
            "/api/stock_movements/export",
            "/api/inventories/export",
        ]) {
            expect(isReadable(get(url)), url).toBe(false);
        }
    });

    it("ne garde que les lectures, ni les envois ni les recherches tapées", () => {
        expect(isReadable(new HttpRequest("POST", "/api/sales", {}))).toBe(false);
        expect(isReadable(get("/api/products", { search: "riz" }))).toBe(false);
        expect(isReadable(get("/api/stock_movements", { productId: "3" }))).toBe(true);
    });

    it("range la copie par compte, avec les paramètres de la page", () => {
        const req = get("/api/products", { page: "1" });

        expect(copyKey(7, req)).toBe("7:/products?page=1");
        expect(copyKey(8, req)).not.toBe(copyKey(7, req));
        expect(copyKey(7, get("/api/products", { page: "2" }))).not.toBe(copyKey(7, req));
    });
});

describe("copies hors ligne", () => {
    beforeEach(() => clearCopies());

    it("n'en garde qu'un nombre limité, les plus anciennes partent d'abord", async () => {
        for (let i = 0; i <= MAX_COPIES; i++) void saveCopy(`1:/sales/${i}`, { id: i });
        await saveCopy("1:/sales/last", { id: "last" });

        expect(await readCopy("1:/sales/0")).toBeUndefined();
        expect(await readCopy("1:/sales/1")).toBeUndefined();
        expect((await readCopy("1:/sales/2"))?.body).toEqual({ id: 2 });
        expect((await readCopy("1:/sales/last"))?.body).toEqual({ id: "last" });
    });
});

describe("offlineCopyInterceptor", () => {
    let http: HttpClient;
    let httpMock: HttpTestingController;
    let user: { id: number } | null;
    let remembered: boolean;

    beforeEach(async () => {
        await clearCopies();
        user = { id: 7 };
        remembered = true;

        TestBed.configureTestingModule({
            providers: [
                provideRouter([]),
                provideHttpClient(withInterceptors([offlineCopyInterceptor])),
                provideHttpClientTesting(),
                {
                    provide: AuthService,
                    useValue: { user: () => user, isRemembered: () => remembered },
                },
            ],
        });

        http = TestBed.inject(HttpClient);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => httpMock.verify());

    const offline = { status: 0, statusText: "Unknown Error" };

    async function visitOnline(url: string, body: object) {
        const done = firstValueFrom(http.get(url));
        httpMock.expectOne(url).flush(body);
        await done;
        await settle();
    }

    function visitOffline(url: string) {
        const done = firstValueFrom(http.get(url, { observe: "response" }));
        httpMock.expectOne(url).error(new ProgressEvent("error"), offline);
        return done;
    }

    it("garde la réponse en ligne et la ressert sans réseau, avec sa date", async () => {
        await visitOnline("/api/products/5", { id: 5, name: "Riz" });

        const res = await visitOffline("/api/products/5");

        expect(res.body).toEqual({ id: 5, name: "Riz" });
        expect(res.headers.get(COPY_HEADER)).toBeTruthy();
        expect(TestBed.inject(OfflineCopiesService).shownAt()).toBe(res.headers.get(COPY_HEADER));
    });

    it("ne laisse ni bénéfice ni valeur du stock sur l'appareil", async () => {
        await visitOnline("/api/dashboard/summary", {
            cash: { id: 4, balance: 9500 },
            stockValue: 4860000,
            todayProfit: 86000,
            todayMargin: 40,
            totalCredit: { amount: 12000, count: 2 },
        });

        const res = await visitOffline("/api/dashboard/summary");

        expect(res.body).toEqual({
            cash: { id: 4, balance: 9500 },
            stockValue: null,
            todayProfit: null,
            todayMargin: null,
            totalCredit: null,
        });
    });

    it("ne date pas le bandeau pour les alertes de la cloche, sauf sur leur page", async () => {
        await visitOnline("/api/low-stock-alerts", []);
        await visitOffline("/api/low-stock-alerts");
        const copies = TestBed.inject(OfflineCopiesService);
        expect(copies.shownAt()).toBeNull();

        await copies.showDateOf(7, "/low-stock-alerts");

        expect(copies.shownAt()).toBeTruthy();
    });

    it("n'annonce pas de date pour les réglages chargés par toutes les pages", async () => {
        await visitOnline("/api/shop-settings", { name: "Boutique" });

        const res = await visitOffline("/api/shop-settings");

        expect(res.body).toEqual({ name: "Boutique" });
        expect(TestBed.inject(OfflineCopiesService).shownAt()).toBeNull();
    });

    it("ne montre jamais à un autre compte la copie faite par l'admin", async () => {
        await visitOnline("/api/products/5", { id: 5, purchase_price: 900 });

        user = { id: 8 };
        const error = await visitOffline("/api/products/5").catch((err) => err);

        expect(error).toBeInstanceOf(HttpErrorResponse);
        expect(error.status).toBe(0);
    });

    it("ne garde rien si le compte a changé ou s'est déconnecté pendant la requête", async () => {
        for (const next of [{ id: 8 }, null]) {
            user = { id: 7 };
            const done = firstValueFrom(http.get("/api/products/5"));

            user = next;
            httpMock.expectOne("/api/products/5").flush({ id: 5, purchase_price: 900 });
            await done;
            await settle();

            expect(await readCopy(copyKey(7, get("/api/products/5")))).toBeUndefined();
        }
    });

    it("ne garde rien quand la session n'est pas mémorisée sur l'appareil", async () => {
        remembered = false;
        await visitOnline("/api/products/5", { id: 5, name: "Riz" });

        expect(await readCopy(copyKey(7, get("/api/products/5")))).toBeUndefined();
    });

    it("laisse passer l'erreur quand la page n'a jamais été ouverte", async () => {
        const error = await visitOffline("/api/sales/40").catch((err) => err);

        expect(error.status).toBe(0);
    });

    it("ne garde pas les adresses hors de la liste", async () => {
        await visitOnline("/api/reports/summary", { revenue: 1000 });

        const done = firstValueFrom(http.get("/api/reports/summary")).catch((err) => err);
        httpMock.expectOne("/api/reports/summary").error(new ProgressEvent("error"), offline);

        expect((await done).status).toBe(0);
    });

    it("ne remplace pas une vraie erreur du serveur par la copie", async () => {
        await visitOnline("/api/sales/31", { id: 31 });

        const done = firstValueFrom(http.get("/api/sales/31")).catch((err) => err);
        httpMock.expectOne("/api/sales/31").flush({}, { status: 404, statusText: "Not Found" });

        expect((await done).status).toBe(404);
    });

    it("efface tout à la fin de la session", async () => {
        await visitOnline("/api/customers", { rows: [] });

        await clearCopies();

        const error = await visitOffline("/api/customers").catch((err) => err);
        expect(error.status).toBe(0);
    });

    it("liste les pages déjà disponibles pour ce compte seulement", async () => {
        await visitOnline("/api/products", { data: [] });
        await visitOnline("/api/sales", { data: [] });

        const copies = TestBed.inject(OfflineCopiesService);

        expect((await copies.availablePages(7)).map((page) => page.label)).toEqual([
            "Produits",
            "Ventes",
        ]);
        expect(await copies.availablePages(8)).toEqual([]);
    });

    it("ne touche pas aux réponses servies en ligne", async () => {
        const done = firstValueFrom(http.get("/api/sales/31", { observe: "response" }));
        httpMock.expectOne("/api/sales/31").flush({ id: 31 });

        const res = (await done) as HttpResponse<unknown>;
        expect(res.headers.get(COPY_HEADER)).toBeNull();
    });
});

describe("OfflineCopiesService", () => {
    let copies: OfflineCopiesService;
    let router: Router;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideRouter([{ path: "**", children: [] }])],
        });

        copies = TestBed.inject(OfflineCopiesService);
        router = TestBed.inject(Router);
    });

    it("annonce la copie la plus ancienne de la page", () => {
        copies.markShown("2026-11-27T10:00:00.000Z");
        copies.markShown("2026-11-25T10:00:00.000Z");
        copies.markShown("2026-11-26T10:00:00.000Z");

        expect(copies.shownAt()).toBe("2026-11-25T10:00:00.000Z");
    });

    it("oublie la date en changeant de page, pas en changeant un filtre", async () => {
        await router.navigateByUrl("/products");
        copies.markShown("2026-11-25T10:00:00.000Z");

        await router.navigateByUrl("/products?page=2");
        expect(copies.shownAt()).toBe("2026-11-25T10:00:00.000Z");

        await router.navigateByUrl("/customers");
        expect(copies.shownAt()).toBeNull();
    });
});
