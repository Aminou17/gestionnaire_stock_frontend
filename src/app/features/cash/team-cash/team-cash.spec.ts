import { signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";

import { TeamCash } from "./team-cash";
import { AuthService } from "../../../core/auth/auth.service";
import { DayCashSession, LateCashSession } from "../../../core/cash/cash.model";
import { CashSessionService } from "../../../core/cash/cash-session.service";

const row = (overrides: Partial<DayCashSession>): DayCashSession => ({
    id: 1,
    sessionDate: "2026-12-07",
    status: "OPEN",
    openedBy: 1,
    openedByName: "Adam",
    closedByName: null,
    closedAt: null,
    openingAmount: 0,
    sold: 0,
    taken: 0,
    expected: 0,
    actualAmount: null,
    difference: null,
    closingNote: null,
    keptForTomorrow: false,
    ...overrides,
});

describe("TeamCash", () => {
    let fixture: ComponentFixture<TeamCash>;
    let el: HTMLElement;
    const text = () => el.textContent!.replace(/\s+/g, " ");
    const collect = vi.fn(() => of({ count: 2, total: 13000 }));

    async function render(sessions: DayCashSession[], late: LateCashSession[] = []) {
        await TestBed.configureTestingModule({
            imports: [TeamCash],
            providers: [
                provideRouter([]),
                {
                    provide: CashSessionService,
                    useValue: {
                        getDay: () =>
                            of({
                                date: "2026-12-07",
                                sessions,
                                late,
                                totals: { sold: 0, taken: 0, expected: 0, difference: 0 },
                            }),
                        collect,
                    },
                },
                { provide: AuthService, useValue: { user: signal({ id: 1, role: "admin" }) } },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(TeamCash);
        el = fixture.nativeElement;
        await fixture.whenStable();
    }

    const names = () => [...el.querySelectorAll(".row-name")].map((node) => node.textContent!.trim());

    it("should stay hidden when the owner is alone", async () => {
        await render([row({ expected: 5000 })]);

        expect(el.querySelector("section")).toBeNull();
    });

    it("should show each register with its gap, its reason and the total in the drawers", async () => {
        await render([
            row({ expected: 5000 }),
            row({
                id: 2,
                openedBy: 4,
                openedByName: "Awa",
                status: "CLOSED",
                sold: 20000,
                expected: 25000,
                actualAmount: 24000,
                difference: -1000,
                closingNote: "monnaie",
            }),
            row({ id: 3, openedBy: 5, openedByName: "Issa", status: "CLOSED", expected: 3000, actualAmount: 2000, difference: -1000 }),
        ]);

        expect(text()).toContain("Ma caisse");
        expect(text()).toContain("Raison : monnaie");
        expect(text()).toContain("Raison pas encore donnée");
        expect(text()).toMatch(/31\D000 F dans les tiroirs/);
        expect(text()).toMatch(/Manque 1\D000/);
        expect(el.querySelectorAll(".badge-danger").length).toBe(2);
    });

    it("should put first what needs a look, and color each state", async () => {
        await render(
            [
                row({ id: 1, status: "CLOSED", expected: 5000, actualAmount: 5000, difference: 0 }),
                row({ id: 2, openedBy: 4, openedByName: "Awa", expected: 8000 }),
                row({ id: 3, openedBy: 5, openedByName: "Issa", status: "CLOSED", expected: 3000, actualAmount: 3500, difference: 500, closingNote: "pourboire" }),
                row({ id: 4, openedBy: 6, openedByName: "Moussa", status: "CLOSED", expected: 3000, actualAmount: 2000, difference: -1000 }),
            ],
            [{ id: 9, sessionDate: "2026-12-05", openedBy: 7, openedByName: "Fati", expected: 7000, count: 2 }],
        );

        expect(names()).toEqual(["Fati", "Moussa", "Issa", "Awa", "Ma caisse"]);
        const badges = [...el.querySelectorAll(".badge")].map((node) => node.className.replace("badge ", ""));
        expect(badges).toEqual(["badge-danger", "badge-danger", "badge-warning", "badge-primary", "badge-success"]);
        expect(text()).toContain("Pas comptée");
        expect(text()).toContain("2 jours");
        expect(text()).toMatch(/En trop 500/);
        expect(text()).toContain("Juste");
    });

    it("should open the sheet of a register, but not my own open register", async () => {
        await render([row({ expected: 5000 }), row({ id: 2, openedBy: 4, openedByName: "Awa", expected: 8000 })]);

        const links = [...el.querySelectorAll<HTMLAnchorElement>("a.row-name")];
        expect(links.map((link) => link.textContent!.trim())).toEqual(["Awa"]);
        expect(links[0].getAttribute("href")).toBe("/cash/sessions/2");
    });

    it("should collect the counted money of every register after a confirmation", async () => {
        await render([
            row({ expected: 5000 }),
            row({ id: 2, openedBy: 4, openedByName: "Awa", status: "CLOSED", expected: 8000, actualAmount: 8000, difference: 0 }),
            row({ id: 3, openedBy: 5, openedByName: "Issa", status: "CLOSED", expected: 5000, actualAmount: 5000, difference: 0 }),
        ]);
        const collected = vi.fn();
        fixture.componentInstance.collected.subscribe(collected);

        const button = el.querySelector<HTMLButtonElement>("button.collect")!;
        expect(button.textContent).toMatch(/13\D000/);

        // Jsdom n'implémente pas showModal / close
        const dialog = el.querySelector("dialog")!;
        dialog.showModal = function () {
            this.open = true;
        };
        dialog.close = function () {
            this.open = false;
        };
        button.click();
        expect(dialog.open).toBe(true);

        el.querySelector<HTMLButtonElement>("dialog button[type=submit]")!.click();
        expect(collect).toHaveBeenCalled();
        expect(collected).toHaveBeenCalled();
        expect(dialog.open).toBe(false);
    });

    it("should not offer to collect while no register is counted", async () => {
        await render([row({ expected: 5000 }), row({ id: 2, openedBy: 4, openedByName: "Awa", expected: 8000 })]);

        expect(el.querySelector("button.collect")).toBeNull();
    });
});
