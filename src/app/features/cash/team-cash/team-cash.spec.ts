import { signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";

import { TeamCash } from "./team-cash";
import { AuthService } from "../../../core/auth/auth.service";
import { DayCashSession } from "../../../core/cash/cash.model";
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
    ...overrides,
});

describe("TeamCash", () => {
    let fixture: ComponentFixture<TeamCash>;
    let el: HTMLElement;
    const text = () => el.textContent!.replace(/\s+/g, " ");

    async function render(sessions: DayCashSession[]) {
        await TestBed.configureTestingModule({
            imports: [TeamCash],
            providers: [
                provideRouter([]),
                {
                    provide: CashSessionService,
                    useValue: {
                        getDay: () =>
                            of({ date: "2026-12-07", sessions, totals: { sold: 0, taken: 0, expected: 0, difference: 0 } }),
                    },
                },
                { provide: AuthService, useValue: { user: signal({ id: 1, role: "admin" }) } },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(TeamCash);
        el = fixture.nativeElement;
        await fixture.whenStable();
    }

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
        expect(text()).toContain("Awa");
        expect(text()).toContain("Raison : monnaie");
        expect(text()).toContain("Raison pas encore donnée");
        expect(text()).toMatch(/Aujourd'hui dans les tiroirs 31[\s ]000/);
        expect(el.querySelectorAll(".badge-danger").length).toBe(2);
    });

    it("should take the money of another person, never from an empty drawer nor from mine", async () => {
        await render([
            row({ expected: 5000 }),
            row({ id: 2, openedBy: 4, openedByName: "Awa", expected: 8000 }),
            row({ id: 3, openedBy: 5, openedByName: "Issa", expected: 0 }),
        ]);
        const taken = vi.fn();
        fixture.componentInstance.take.subscribe(taken);

        const buttons = el.querySelectorAll<HTMLButtonElement>("button.take");
        expect(buttons.length).toBe(1);

        buttons[0].click();
        expect(taken).toHaveBeenCalledWith({ sessionId: 2, name: "Awa", available: 8000 });
    });
});
