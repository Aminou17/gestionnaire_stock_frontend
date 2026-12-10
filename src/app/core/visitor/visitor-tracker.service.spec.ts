import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { NavigationEnd, Router } from "@angular/router";
import { Subject } from "rxjs";

import { AuthService } from "../auth/auth.service";
import { VisitorTracker } from "./visitor-tracker.service";

describe("VisitorTracker", () => {
    const events = new Subject<unknown>();
    const sessionOpened = signal<{ kind: string; at: number } | null>(null);
    let loggedIn = false;
    let owner = false;
    let sent: { url: string; body: Record<string, unknown> }[];

    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        sessionStorage.setItem("visitor_geo", "none");
        sent = [];
        loggedIn = false;
        owner = false;
        vi.spyOn(window, "fetch").mockImplementation(async (url, init) => {
            sent.push({ url: String(url), body: JSON.parse(String(init?.body)) });
            return new Response(null, { status: 204 });
        });

        TestBed.configureTestingModule({
            providers: [
                { provide: Router, useValue: { events } },
                {
                    provide: AuthService,
                    useValue: {
                        sessionOpened,
                        isLoggedIn: () => loggedIn,
                        isOwner: () => owner,
                        token: "jeton",
                    },
                },
            ],
        });
    });

    afterEach(() => vi.restoreAllMocks());

    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

    it("should send each public page once, without the query, with the same visitor id", async () => {
        TestBed.inject(VisitorTracker).start();
        events.next(new NavigationEnd(1, "/register?code=AB12", "/register?code=AB12"));
        events.next(new NavigationEnd(2, "/register", "/register"));
        events.next(new NavigationEnd(3, "/", "/"));
        await flush();

        expect(sent.map((s) => s.body["path"])).toEqual(["/register", "/"]);
        expect(sent[0].body["visitorId"]).toBe(sent[1].body["visitorId"]);
        expect(sent[0].url).toContain("/visits");
    });

    it("should not count pages once logged in, nor anything from the owner's browser", async () => {
        const tracker = TestBed.inject(VisitorTracker);
        tracker.start();
        loggedIn = true;
        events.next(new NavigationEnd(1, "/dashboard", "/dashboard"));

        owner = true;
        sessionOpened.set({ kind: "login", at: 1 });
        TestBed.tick();
        loggedIn = false;
        events.next(new NavigationEnd(2, "/", "/"));
        await flush();

        expect(sent).toEqual([]);
        expect(localStorage.getItem("visitor_staff")).toBe("1");
    });
});
