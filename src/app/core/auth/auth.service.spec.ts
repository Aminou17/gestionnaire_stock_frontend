import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { Router, provideRouter } from "@angular/router";

import { AuthService, User } from "./auth.service";
import { readCopy, saveCopy } from "../offline/offline-copies";
import { fakeToken } from "../../../testing/fake-token";

describe("AuthService", () => {
    let service: AuthService;
    let httpMock: HttpTestingController;

    const user: User = { id: 1, name: "Adam", email: "adam@test.com", role: "manager" };

    function setup() {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
        });
        service = TestBed.inject(AuthService);
        httpMock = TestBed.inject(HttpTestingController);
    }

    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
    });

    afterEach(() => httpMock.verify());

    it("should call the login endpoint and store the session in localStorage", () => {
        setup();
        const token = fakeToken();

        service.login("adam@test.com", "secret").subscribe();

        const req = httpMock.expectOne("/api/auth/login");
        expect(req.request.method).toBe("POST");
        expect(req.request.body).toEqual({ email: "adam@test.com", password: "secret" });
        req.flush({ message: "Connexion réussie.", token, user });

        expect(localStorage.getItem("token")).toBe(token);
        expect(service.user()).toEqual(user);
        expect(service.isLoggedIn()).toBe(true);
        expect(service.isAdmin()).toBe(false);
    });

    it('should use sessionStorage when "remember me" is unchecked', () => {
        setup();
        const token = fakeToken();

        service.login("adam@test.com", "secret", false).subscribe();
        httpMock.expectOne("/api/auth/login").flush({ message: "", token, user });

        expect(sessionStorage.getItem("token")).toBe(token);
        expect(localStorage.getItem("token")).toBeNull();
    });

    it("should restore the session from storage", () => {
        localStorage.setItem("token", fakeToken());
        localStorage.setItem("user", JSON.stringify(user));
        setup();

        expect(service.isLoggedIn()).toBe(true);
        expect(service.user()?.name).toBe("Adam");
    });

    it("should not be logged in when the token is expired", () => {
        localStorage.setItem("token", fakeToken(-60));
        localStorage.setItem("user", JSON.stringify(user));
        setup();

        expect(service.isLoggedIn()).toBe(false);
        expect(localStorage.getItem("token")).toBeNull();
    });

    it("should not crash on corrupted storage values", () => {
        localStorage.setItem("token", "pas-un-jwt");
        localStorage.setItem("user", "{cassé");
        setup();

        expect(service.user()).toBeNull();
        expect(service.isLoggedIn()).toBe(false);
        expect(localStorage.getItem("token")).toBeNull();
    });

    it("should refresh the user from /auth/me", () => {
        localStorage.setItem("token", fakeToken());
        localStorage.setItem("user", JSON.stringify(user));
        setup();

        service.refreshUser().subscribe();
        httpMock.expectOne("/api/auth/me").flush({ ...user, name: "Adam B.", role: "admin" });

        expect(service.user()?.name).toBe("Adam B.");
        expect(service.isAdmin()).toBe(true);
        expect(JSON.parse(localStorage.getItem("user")!).name).toBe("Adam B.");
    });

    it("should update the profile and keep the new name in the session", () => {
        setup();

        service.updateProfile("Adam", "Traoré", "adam@test.com").subscribe();
        const req = httpMock.expectOne("/api/auth/me");
        expect(req.request.method).toBe("PUT");
        expect(req.request.body).toEqual({
            firstName: "Adam",
            lastName: "Traoré",
            email: "adam@test.com",
        });
        req.flush({
            id: 1,
            name: "Adam Traoré",
            firstName: "Adam",
            lastName: "Traoré",
            email: "adam@test.com",
            role: "admin",
        });

        expect(service.user()?.name).toBe("Adam Traoré");
        expect(service.user()?.firstName).toBe("Adam");
    });

    it("should send both passwords to change the password", () => {
        setup();

        service.changePassword("ancien-mdp", "nouveau-mdp").subscribe();
        const req = httpMock.expectOne("/api/auth/password");
        expect(req.request.method).toBe("PUT");
        expect(req.request.body).toEqual({
            currentPassword: "ancien-mdp",
            newPassword: "nouveau-mdp",
        });
        req.flush({ message: "Mot de passe modifié.", token: "nouveau-token" });

        expect(service.token).toBe("nouveau-token");
        expect(localStorage.getItem("token") ?? sessionStorage.getItem("token")).toBe(
            "nouveau-token",
        );
    });

    it("should post the email to the forgot-password endpoint", () => {
        setup();

        service.forgotPassword("adam@test.com").subscribe();

        const req = httpMock.expectOne("/api/auth/forgot-password");
        expect(req.request.method).toBe("POST");
        expect(req.request.body).toEqual({ email: "adam@test.com" });
        expect(req.request.headers.has("Authorization")).toBe(false);
        req.flush({ message: "ok" });
    });

    it("should post the token and the new password to the reset-password endpoint", () => {
        setup();

        service.resetPassword("a".repeat(64), "nouveau-mdp").subscribe();

        const req = httpMock.expectOne("/api/auth/reset-password");
        expect(req.request.method).toBe("POST");
        expect(req.request.body).toEqual({ token: "a".repeat(64), newPassword: "nouveau-mdp" });
        req.flush({ message: "ok" });
    });

    it("should remove mustChangePassword from the kept user after changing the password", () => {
        localStorage.setItem("token", fakeToken());
        localStorage.setItem("user", JSON.stringify({ ...user, mustChangePassword: true }));
        setup();
        expect(service.user()?.mustChangePassword).toBe(true);

        service.changePassword("provisoire", "nouveau-mdp").subscribe();
        httpMock.expectOne("/api/auth/password").flush({ message: "ok", token: fakeToken() });

        expect(service.user()?.mustChangePassword).toBe(false);
        expect(JSON.parse(localStorage.getItem("user")!).mustChangePassword).toBe(false);
    });

    it("should clear the session and redirect to /login on logout", () => {
        localStorage.setItem("token", fakeToken());
        localStorage.setItem("user", JSON.stringify(user));
        setup();
        const navigate = vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);

        service.logout();

        expect(service.isLoggedIn()).toBe(false);
        expect(service.user()).toBeNull();
        expect(localStorage.getItem("token")).toBeNull();
        expect(navigate).toHaveBeenCalledWith(["/login"]);
    });

    it("should erase the pages kept for offline reading on logout", async () => {
        localStorage.setItem("token", fakeToken());
        localStorage.setItem("user", JSON.stringify(user));
        setup();
        vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);
        await saveCopy("1:/customers", { rows: [] });

        service.logout();
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(await readCopy("1:/customers")).toBeUndefined();
    });

    it("should erase the offline pages at start when no session is found", async () => {
        await saveCopy("1:/products", { data: [] });

        setup();
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(await readCopy("1:/products")).toBeUndefined();
    });

    it("should keep offline pages only for a remembered session", () => {
        setup();
        service.login("adam@test.com", "secret", false).subscribe();
        httpMock.expectOne("/api/auth/login").flush({ message: "", token: fakeToken(), user });
        expect(service.isRemembered()).toBe(false);

        service.login("adam@test.com", "secret", true).subscribe();
        httpMock.expectOne("/api/auth/login").flush({ message: "", token: fakeToken(), user });
        expect(service.isRemembered()).toBe(true);
    });

    it("should call logout-all, clear the session and redirect to /login", () => {
        localStorage.setItem("token", fakeToken());
        localStorage.setItem("user", JSON.stringify(user));
        setup();
        const navigate = vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);

        service.logoutAll().subscribe();

        const req = httpMock.expectOne("/api/auth/logout-all");
        expect(req.request.method).toBe("POST");
        req.flush(null);

        expect(service.isLoggedIn()).toBe(false);
        expect(localStorage.getItem("token")).toBeNull();
        expect(navigate).toHaveBeenCalledWith(["/login"]);
    });

    it("should keep the session when logout-all fails", () => {
        localStorage.setItem("token", fakeToken());
        localStorage.setItem("user", JSON.stringify(user));
        setup();
        const navigate = vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);

        service.logoutAll().subscribe({ error: () => {} });
        httpMock.expectOne("/api/auth/logout-all").flush({}, { status: 500, statusText: "Erreur" });

        expect(service.isLoggedIn()).toBe(true);
        expect(navigate).not.toHaveBeenCalled();
    });

    it("should not open a session when the owner still has to give a code", () => {
        setup();
        let challenge: unknown;

        service.login("proprio@test.com", "secret").subscribe((res) => (challenge = res));
        httpMock
            .expectOne("/api/auth/login")
            .flush({ twoFactorRequired: true, twoFactorToken: "jeton" });

        expect(challenge).toEqual({ twoFactorRequired: true, twoFactorToken: "jeton" });
        expect(service.isLoggedIn()).toBe(false);
        expect(localStorage.getItem("token")).toBeNull();
    });

    it("should open the session once the code is verified", () => {
        setup();
        const token = fakeToken();

        service.verifyTwoFactor("jeton", "123456").subscribe();

        const req = httpMock.expectOne("/api/auth/2fa/verify");
        expect(req.request.body).toEqual({ twoFactorToken: "jeton", code: "123456" });
        req.flush({ message: "", token, user: { ...user, role: "owner" } });

        expect(localStorage.getItem("token")).toBe(token);
        expect(service.isOwner()).toBe(true);
    });

    it("envoie le fuseau de l'appareil à l'inscription", () => {
        setup();
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

        service
            .register({ website: "", elapsedMs: 5000 } as Parameters<AuthService["register"]>[0])
            .subscribe();

        const req = httpMock.expectOne("/api/auth/register");
        expect(req.request.body.timeZone).toBe(zone);
        req.flush({ message: "Boutique créée.", verificationRequired: true, email: "a@b.c" });
    });
});
