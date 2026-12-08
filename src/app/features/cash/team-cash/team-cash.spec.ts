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

    async function render(
        sessions: DayCashSession[],
        late: LateCashSession[] = [],
        drawerFloat: number | null = null,
    ) {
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
        fixture.componentRef.setInput("drawerFloat", drawerFloat);
        el = fixture.nativeElement;
        await fixture.whenStable();
    }

    const names = () => [...el.querySelectorAll(".row-name")].map((node) => node.textContent!.trim());

    it("should stay hidden when the owner is alone", async () => {
        await render([row({ expected: 5000 })]);

        expect(el.querySelector("section")).toBeNull();
    });

    it("should show each register of the team with its gap, its reason and their total", async () => {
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

        // Ma caisse est déjà dans la grande carte : ni la liste ni son total ne la comptent
        expect(text()).not.toContain("Ma caisse");
        expect(text()).toContain("« monnaie »");
        expect(text()).toContain("Raison pas encore donnée");
        expect(el.querySelector(".team-total")?.textContent).toMatch(/26\D000 F/);
        expect(text()).toMatch(/Manque 1\D000/);
        expect(el.querySelectorAll(".row-status.warning").length).toBe(2);
        expect([...el.querySelectorAll(".avatar")].map((node) => node.textContent!.trim())).toEqual(["IS", "AW"]);
        // Vendu, pris et attendu restent dans la fiche
        expect(text()).not.toContain("Vendu");
    });

    it("should put first what needs a look, and color each state", async () => {
        await render(
            [
                row({ id: 1, status: "CLOSED", expected: 5000, actualAmount: 5000, difference: 0 }),
                row({ id: 2, openedBy: 4, openedByName: "Awa", expected: 8000 }),
                row({ id: 3, openedBy: 5, openedByName: "Issa", status: "CLOSED", expected: 3000, actualAmount: 3500, difference: 500, closingNote: "pourboire" }),
                row({ id: 4, openedBy: 6, openedByName: "Moussa", status: "CLOSED", expected: 3000, actualAmount: 2000, difference: -1000 }),
            ],
            [{ id: 9, sessionDate: "2026-12-05", openedBy: 7, openedByName: "Fati Ouédraogo", expected: 7000, count: 2, days: 3 }],
        );

        expect(names()).toEqual(["Fati Ouédraogo", "Moussa", "Issa", "Awa"]);
        const tones = [...el.querySelectorAll(".row-status")].map((node) =>
            ["danger", "warning", "neutral", "success"].find((tone) => node.classList.contains(tone)),
        );
        expect(tones).toEqual(["danger", "warning", "warning", "neutral"]);
        // Le retard se lit par personne, pas par jour
        expect(text()).toContain("Pas comptée depuis 3 jours");
        expect(text()).toContain("Pas encore comptée");
        expect(text()).toMatch(/En trop 500/);
    });

    it("should write a delay on the person's line of the day instead of adding a second line", async () => {
        await render(
            [row({ id: 2, openedBy: 4, openedByName: "Awa Traoré", expected: 8000 })],
            [{ id: 9, sessionDate: "2026-12-05", openedBy: 4, openedByName: "Awa Traoré", expected: 7000, count: 1, days: 2 }],
        );

        expect(names()).toEqual(["Awa Traoré"]);
        expect(el.querySelector(".row-status")?.textContent?.trim()).toBe("Pas comptée depuis 2 jours");
        // Une seule ligne : pas de total qui la répète
        expect(el.querySelector(".team-total")).toBeNull();
        // La ligne ouvre la caisse du jour : la compter règle aussi les jours oubliés
        expect(el.querySelector("a.row-name")?.getAttribute("href")).toBe("/cash/sessions/2");
    });

    it("should keep Collect visible but disabled when every counted register holds less than the float", async () => {
        await render(
            [row({ id: 2, openedBy: 4, openedByName: "Awa", status: "CLOSED", expected: 3000, actualAmount: 3000, difference: 0 })],
            [],
            5000,
        );

        const button = el.querySelector<HTMLButtonElement>(".collect")!;
        expect(button.disabled).toBe(true);
        expect(text()).toMatch(/Rien à ramasser : chaque caisse comptée a moins que le fond de 5\D000 F/);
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

    it("should leave the float of the settings in each register when collecting", async () => {
        await render(
            [
                row({ expected: 5000 }),
                row({ id: 2, openedBy: 4, openedByName: "Awa", status: "CLOSED", expected: 8000, actualAmount: 8000, difference: 0 }),
                row({ id: 3, openedBy: 5, openedByName: "Issa", status: "CLOSED", expected: 2000, actualAmount: 2000, difference: 0 }),
            ],
            [],
            5000,
        );

        // Awa : 8 000 − 5 000 ; Issa garde tout
        expect(el.querySelector("button.collect")!.textContent).toMatch(/Ramasser\s*3\D000/);
        expect(text()).toMatch(/Elle garde 5\D000 F pour demain/);
    });
});
