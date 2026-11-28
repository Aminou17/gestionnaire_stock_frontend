import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { Router, provideRouter } from "@angular/router";

import { DemoService } from "./demo.service";
import { AuthService } from "../auth/auth.service";
import { ToastService } from "../../shared/toast/toast.service";
import { fakeToken } from "../../../testing/fake-token";

describe("DemoService", () => {
    let service: DemoService;
    let auth: AuthService;
    let httpMock: HttpTestingController;

    const demoSession = () => ({
        message: "Démonstration prête.",
        token: fakeToken(),
        refreshToken: "session",
        user: { id: 90, name: "Invité", email: "demo-1@demo.invalid", role: "admin" as const },
        access: {
            state: "unlimited" as const,
            endsAt: null,
            daysLeft: null,
            blocked: false,
            demo: true,
            demoEndsAt: new Date(Date.now() + 23 * 3_600_000).toISOString(),
        },
    });

    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
        });
        service = TestBed.inject(DemoService);
        auth = TestBed.inject(AuthService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
        vi.useRealTimers();
    });

    it("should create the demo, open the session and go to the dashboard after the wait", async () => {
        vi.useFakeTimers();
        const navigate = vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);

        service.start("");
        expect(service.starting()).toBe(true);

        const req = httpMock.expectOne("/api/demo");
        expect(req.request.method).toBe("POST");
        expect(req.request.body.website).toBe("");
        expect(typeof req.request.body.elapsedMs).toBe("number");
        req.flush(demoSession());

        // L'écran d'attente reste assez longtemps pour se lire
        expect(navigate).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1400);

        expect(auth.isDemo()).toBe(true);
        expect(navigate).toHaveBeenCalledWith(["/dashboard"]);
    });

    it("should show the API message when the demo cannot start", async () => {
        vi.useFakeTimers();
        service.start("");

        httpMock.expectOne("/api/demo").flush(
            {
                code: "DEMO_LIMIT",
                message: "Vous avez déjà ouvert 3 démonstrations cette heure-ci.",
            },
            { status: 429, statusText: "Too Many Requests" },
        );
        await vi.advanceTimersByTimeAsync(1400);

        expect(service.starting()).toBe(false);
        expect(service.error()).toContain("3 démonstrations");
        expect(auth.isDemo()).toBe(false);
    });

    it("should remind once, in the demo only, that the first product will be erased", () => {
        const toast = TestBed.inject(ToastService);

        expect(service.remindFirstProduct()).toBe(false);

        auth.openDemoSession(demoSession());

        expect(service.remindFirstProduct()).toBe(true);
        expect(toast.message()).toContain("sera effacé avec la démo");
        toast.runAction();
        expect(service.keepOpen()).toBe(true);

        expect(service.remindFirstProduct()).toBe(false);
    });

    it("should send the keep form to the API", () => {
        service
            .keep({
                shopName: "Chez Fatou",
                adminName: "Fatou Ouédraogo",
                email: "fatou@exemple-boutique.test",
                password: "Boutique-2026!",
                phone: "+226 70 12 34 56",
                country: "Burkina Faso",
                keepAdditions: false,
                website: "",
                elapsedMs: 9000,
            })
            .subscribe();

        const req = httpMock.expectOne("/api/demo/convert");
        expect(req.request.method).toBe("POST");
        expect(req.request.body.keepAdditions).toBe(false);
        req.flush({ verificationRequired: true, email: "fatou@exemple-boutique.test" });
    });
});
