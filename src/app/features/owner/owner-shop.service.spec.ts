import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";

import { OwnerShopService } from "./owner-shop.service";

describe("OwnerShopService", () => {
    let service: OwnerShopService;
    let httpMock: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting()],
        });
        service = TestBed.inject(OwnerShopService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => httpMock.verify());

    it("should read the health of all shops and of one shop", () => {
        service.getHealth().subscribe();
        httpMock.expectOne("/api/shops/stats/health").flush([]);

        service.getShopHealth(4).subscribe();
        httpMock.expectOne("/api/shops/4/health").flush({});
    });

    it("should list, create and suspend shops on the owner routes", () => {
        service.getShops().subscribe();
        httpMock.expectOne("/api/shops").flush([]);

        const input = {
            shopName: "Chez Fatou",
            adminName: "Fatou",
            email: "f@x.com",
            password: "12345678",
        };
        service.createShop(input).subscribe();
        const create = httpMock.expectOne("/api/shops");
        expect(create.request.method).toBe("POST");
        expect(create.request.body).toEqual(input);
        create.flush({});

        service.setStatus(3, "SUSPENDED").subscribe();
        const status = httpMock.expectOne("/api/shops/3/status");
        expect(status.request.method).toBe("PATCH");
        expect(status.request.body).toEqual({ status: "SUSPENDED" });
        status.flush({});
    });

    it("should patch the trial of a shop with trialDays", () => {
        service.setTrial(3, 30, "mdp").subscribe();
        const trial = httpMock.expectOne("/api/shops/3/trial");
        expect(trial.request.method).toBe("PATCH");
        expect(trial.request.body).toEqual({ trialDays: 30, confirmPassword: "mdp" });
        trial.flush({});

        service.setTrial(3, null, "mdp").subscribe();
        const removed = httpMock.expectOne("/api/shops/3/trial");
        expect(removed.request.body).toEqual({ trialDays: null, confirmPassword: "mdp" });
        removed.flush({});
    });

    it("should send the password with the purge, the paid date and the temporary password", () => {
        service.purgeShop(3, "mdp").subscribe();
        const purge = httpMock.expectOne("/api/shops/3/purge");
        expect(purge.request.method).toBe("DELETE");
        expect(purge.request.body).toEqual({ confirmPassword: "mdp" });
        purge.flush(null);

        service.setPaidUntil(3, "2027-01-15", "mdp").subscribe();
        const paid = httpMock.expectOne("/api/shops/3/paid-until");
        expect(paid.request.body).toEqual({ paidUntil: "2027-01-15", confirmPassword: "mdp" });
        paid.flush({});

        service.setTemporaryPassword(3, 7, "mdp").subscribe();
        const temp = httpMock.expectOne("/api/shops/3/temporary-password");
        expect(temp.request.body).toEqual({ userId: 7, confirmPassword: "mdp" });
        temp.flush({ password: "x" });
    });
});
