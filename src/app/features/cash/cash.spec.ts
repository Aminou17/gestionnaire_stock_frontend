import { signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of, throwError } from "rxjs";

import { Cash } from "./cash";
import { NetworkService } from "../../core/offline/network.service";
import { AuthService } from "../../core/auth/auth.service";
import { CashSessionDetail, CashToday } from "../../core/cash/cash.model";
import { CashSessionService } from "../../core/cash/cash-session.service";
import { LowStockAlertService } from "../../core/stock/low-stock-alert.service";

const openCash: NonNullable<CashToday["cash"]> = {
    id: 4,
    status: "OPEN",
    openingAmount: 5000,
    balance: 9500,
    openedAt: "2026-11-10T08:00:00",
    openedByName: "Yabre M.",
    closedAt: null,
    actualAmount: null,
    difference: null,
};

// La veille, calculée pour que "d'hier" reste vrai quel que soit le jour du test
const yesterday = new Date(Date.now() - 24 * 3600 * 1000).toISOString().slice(0, 10);

const uncounted = {
    id: 3,
    sessionDate: yesterday,
    openedAt: `${yesterday}T08:00:00`,
    openedBy: 1,
    openedByName: "Adam",
    balance: 12000,
    count: 1,
    since: yesterday,
    days: 1,
};

const detail = (overrides: Partial<CashSessionDetail> = {}): CashSessionDetail => ({
    id: 4,
    session_date: "2026-11-10",
    status: "OPEN",
    opening_amount: 5000,
    theoretical_amount: null,
    actual_amount: null,
    difference: null,
    opened_at: "2026-11-10T08:00:00",
    closed_at: null,
    opened_by: 1,
    opened_by_name: "Yabre M.",
    closed_by_name: null,
    closing_note: null,
    closed_by: null,
    movements: [
        {
            id: 1,
            type: "SALE",
            amount: 4500,
            user_id: 2,
            user_name: "Adam K.",
            user_short_name: "Adam",
            reference_type: "sale",
            reference_id: 12,
            sale_number: 112,
            reason_category: null,
            reason: null,
            created_at: "2026-11-10T09:00:00",
        },
    ],
    ...overrides,
});

describe("Cash", () => {
    let fixture: ComponentFixture<Cash>;
    let el: HTMLElement;

    async function render({
        isAdmin = true,
        userId = 1,
        today = {} as Partial<CashToday>,
        session = detail(),
        failToday = false,
        // Le calcul est replié à l'ouverture ; la plupart des tests lisent son détail
        calc = true,
    } = {}) {
        const fullToday: CashToday = {
            cash: openCash,
            uncountedSession: null,
            expectedOpening: 9000,
            blindClose: false,
            ...today,
        };

        await TestBed.configureTestingModule({
            imports: [Cash],
            providers: [
                provideRouter([]),
                {
                    provide: CashSessionService,
                    useValue: {
                        getToday: () =>
                            failToday ? throwError(() => new Error("fail")) : of(fullToday),
                        getSession: () => of(session),
                        getDay: () =>
                            of({ date: "2026-11-10", sessions: [], totals: { sold: 0, taken: 0, expected: 0, difference: 0 } }),
                    },
                },
                {
                    provide: AuthService,
                    useValue: {
                        isAdmin: signal(isAdmin),
                        isOwner: signal(false),
                        user: signal({
                            id: userId,
                            name: "Yabre M.",
                            email: "y@test.com",
                            role: isAdmin ? "admin" : "manager",
                        }),
                        roleLabel: signal(isAdmin ? "Administrateur" : "Employé"),
                    },
                },
                { provide: LowStockAlertService, useValue: { count: signal(0) } },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(Cash);
        el = fixture.nativeElement;
        await fixture.whenStable();
        if (calc) {
            fixture.componentInstance.showCalc.set(true);
            await fixture.whenStable();
        }
    }

    const text = () => el.textContent!.replace(/\s+/g, "");
    const buttons = () =>
        [...el.querySelectorAll("button, a.btn")]
            // Les boutons des boîtes de dialogue sont toujours dans la page, cachés
            .filter((b) => !b.closest("dialog"))
            .map((b) => b.textContent!.trim());

    function stubDialogs() {
        el.querySelectorAll("dialog").forEach((dialog) => {
            dialog.showModal = function () {
                this.open = true;
            };
            dialog.close = function () {
                this.open = false;
            };
        });
    }

    it("should hide « Prendre de l'argent » when the drawer is empty", async () => {
        await render({ isAdmin: false, today: { cash: { ...openCash, balance: 0 } } });

        expect(text()).not.toContain("Prendredel'argent");
        expect(text()).toContain("Payerunedépense");
    });

    it("should keep « Prendre de l'argent » when the amount is hidden (blind count)", async () => {
        await render({ isAdmin: false, today: { cash: { ...openCash, balance: null }, expectedOpening: null } });

        expect(text()).toContain("Prendredel'argent");
    });

    it("should show the balance and the day's movements when the cash is open", async () => {
        await render();

        expect(text()).toContain("Caissedujour");
        // Pas d'heure d'ouverture : la caisse s'ouvre toute seule
        expect(text()).not.toContain("Depuis");
        expect(text()).toContain("Prendredel'argent");
        // Plus de pastille « En cours / À jour » : la phrase de la carte suffit
        expect(text()).not.toContain("Encours");
        expect(text()).toContain("9500F");
        expect(text()).toContain("Vente#112");
        expect(text()).toContain("Ventes4500F");
        expect(buttons()).toContain("Compter la caisse");
        // Plus d'ouverture ni de clôture à faire à la main
        expect(buttons()).not.toContain("Ouvrir la caisse");
        expect(buttons()).not.toContain("Clôturer la caisse");
    });

    it("should make only the label of each summary line a link", async () => {
        await render({ session: detail({ mobile_money_total: 42000 }) });

        const links = [...el.querySelectorAll<HTMLAnchorElement>(".lines .label a")];
        const hrefs = links.map((a) => a.getAttribute("href"));

        expect(hrefs).toContain("/sales?period=today");
        expect(links.length).toBeGreaterThanOrEqual(2);
        // Le montant n'est jamais un lien
        expect(el.querySelectorAll(".lines .amount a").length).toBe(0);
    });

    it("should color the movements of a money line when it is touched", async () => {
        Element.prototype.scrollIntoView = vi.fn();
        await render({
            session: detail({
                movements: [
                    { ...detail().movements[0], id: 2, type: "EXPENSE", amount: 1000 },
                    { ...detail().movements[0], id: 3, type: "DEPOSIT", amount: 2000 },
                ],
            }),
        });

        const lines = [...el.querySelectorAll<HTMLButtonElement>(".lines button.line-link")];
        lines.find((button) => button.textContent!.includes("Dépenses"))!.click();
        await fixture.whenStable();

        expect(el.querySelectorAll(".row.picked").length).toBe(1);
    });

    it("should not link to the sheet of one's own open cash, which redirects here", async () => {
        await render({
            session: detail({
                movements: [{ ...detail().movements[0], id: 3, type: "DEPOSIT", amount: 2000 }],
            }),
        });

        const hrefs = [...el.querySelectorAll(".lines .label a")].map((a) =>
            a.getAttribute("href"),
        );

        expect(hrefs).toEqual(["/sales?period=today"]);
    });

    it("should give the manager the same links, as they can read the day's cash", async () => {
        await render({ isAdmin: false, userId: 2 });

        expect(el.querySelectorAll(".lines .label a").length).toBeGreaterThan(0);
    });

    it("should show the Mobile Money total apart from the drawer", async () => {
        await render({ session: detail({ mobile_money_total: 42000 }) });

        expect(text()).toContain("MobileMoney,horstiroir42000F");
    });

    it("should not show a Mobile Money line without Mobile Money sales", async () => {
        await render();

        expect(text()).not.toContain("MobileMoney");
    });

    it("should highlight the counting button in the evening", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date(2026, 10, 10, 20, 0));

        await render();

        const button = [...el.querySelectorAll("button")].find((b) =>
            b.textContent?.includes("Compter la caisse"),
        );
        expect(button?.classList).toContain("late");
        vi.useRealTimers();
    });

    it("should not highlight the counting button during the day", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date(2026, 10, 10, 11, 0));

        await render();

        expect(el.querySelector(".late")).toBeNull();
        vi.useRealTimers();
    });

    it("should let the owner add, spend and withdraw money", async () => {
        await render();

        const tiles = [...el.querySelectorAll(".quick-tile strong")].map((t) => t.textContent);
        expect(tiles).toEqual(["Payer une dépense", "Prendre de l'argent"]);
        // Mettre de l'argent, plus rare, est rangé dans « … »
        expect(el.querySelector(".quick-more app-action-menu")).not.toBeNull();
        // La dépense se saisit sur sa propre page
        expect(el.querySelector(".quick-tile[href='/expenses/new']")).not.toBeNull();
    });

    it("should let the manager add, spend and withdraw money from the dialog", async () => {
        await render({ isAdmin: false });

        const tiles = [...el.querySelectorAll(".quick-tile strong")].map((t) => t.textContent);
        expect(tiles).toEqual(["Payer une dépense", "Prendre de l'argent"]);
        expect(el.querySelector(".quick-tile[href='/expenses/new']")).toBeNull();
    });

    it("should show the history link to the owner only", async () => {
        await render();
        expect(el.querySelector("a[href='/cash/sessions']")).not.toBeNull();
    });

    it("should hide the history link from the manager", async () => {
        await render({ isAdmin: false });
        expect(el.querySelector("a[href='/cash/sessions']")).toBeNull();
    });

    it("should open the counting dialog with the expected balance", async () => {
        await render();
        stubDialogs();
        const dialogs = el.querySelector("app-count-cash-dialog")!;

        [...el.querySelectorAll("button")]
            .find((b) => b.textContent!.trim() === "Compter la caisse")!
            .click();
        await fixture.whenStable();

        expect(dialogs.querySelector("dialog")!.open).toBe(true);
        expect(dialogs.textContent!.replace(/\s/g, "")).toContain("Ildevraityavoir9500F");
    });

    it("should hide the balance and the summary from the manager in blind mode", async () => {
        await render({
            isAdmin: false,
            today: {
                cash: { ...openCash, balance: null, openingAmount: null },
                blindClose: true,
            },
        });
        stubDialogs();

        expect(text()).toContain("Comptezletiroircesoir");
        expect(text()).not.toContain("9500F");
        expect(text()).not.toContain("Audébutdelajournée");

        [...el.querySelectorAll("button")]
            .find((b) => b.textContent!.trim() === "Compter la caisse")!
            .click();
        await fixture.whenStable();

        const dialog = el.querySelector("app-count-cash-dialog")!;
        expect(dialog.textContent).not.toContain("Il devrait y avoir");
        expect(dialog.textContent).toContain("Vous saurez tout de suite si tout est juste");
    });

    it("should say how much should be in the drawer, with the calculation folded", async () => {
        await render({ calc: false });

        expect(text()).toContain("Ildevraityavoirdansletiroir9500F");
        expect(text()).not.toContain("Ventes4500F");
        expect(buttons()).toContain("Voir le calcul");
    });

    it("should never show a negative drawer", async () => {
        await render({ today: { cash: { ...openCash, balance: -44500 } }, calc: false });

        expect(text()).toContain("Ildevraityavoirdansletiroir0F");
        expect(text()).not.toContain("44500");
    });

    it("should not offer to count before the cash register of the day exists", async () => {
        await render({ today: { cash: null } });

        expect(buttons()).not.toContain("Compter la caisse");
    });

    it("should announce the opening amount while no cash register exists", async () => {
        await render({ today: { cash: null } });

        expect(text()).toContain("Pasencoredeventeaujourd'hui");
        expect(text()).toContain("Dansletiroir9000F");
        expect(buttons()).toContain("Nouvelle vente");
        expect(buttons()).not.toContain("Ouvrir la caisse");
    });

    it("should say the cash register opens with the first sale when the amount is hidden", async () => {
        await render({ isAdmin: false, today: { cash: null, expectedOpening: null } });

        expect(text()).toContain("Pasencoredeventeaujourd'hui");
        expect(text()).not.toContain("Dansletiroir");
        expect(text()).not.toContain("ouvrira");
    });

    it("should say in the card since when the cash register is not counted, with one Count button", async () => {
        await render({ today: { uncountedSession: { ...uncounted, days: 3, count: 2 } } });

        expect(text()).toContain("Pascomptéedepuis3jours");
        // Un seul bouton Compter, toujours le même : il règle aussi les jours oubliés
        expect(buttons().filter((b) => b === "Compter la caisse").length).toBe(1);
        expect(el.querySelector("app-uncounted-cash-notice")).toBeNull();
        // La caisse du jour reste utilisable
        expect(el.querySelector(".quick-tile")).not.toBeNull();
    });

    it("should count the last forgotten cash register when nothing happened today", async () => {
        await render({ today: { cash: null, uncountedSession: uncounted } });
        stubDialogs();

        expect(text()).toContain("Pascomptéedepuishier");
        [...el.querySelectorAll<HTMLButtonElement>("button")]
            .find((b) => b.textContent!.trim() === "Compter la caisse")!
            .click();
        await fixture.whenStable();

        const dialog = el.querySelector("app-count-cash-dialog")!;
        expect(dialog.querySelector("dialog")!.open).toBe(true);
        expect(dialog.textContent!.replace(/\s/g, "")).toContain("Ildevraityavoir12000F");
    });

    it("should show no forgotten line once everything is counted", async () => {
        await render();

        expect(el.querySelector(".late-line")).toBeNull();
    });

    it("should keep the count on screen after a sale made later", async () => {
        await render({
            today: {
                cash: { ...openCash, lastCountedAt: "2026-11-10T18:00:00", lastCountedDifference: 0, movesSinceCount: 1 },
            },
        });

        expect(text()).toContain("Comptéà18:00:toutétaitjuste.");
        expect(text()).toContain("1entréeousortied'argentdepuis,recomptezcesoir.");
    });

    it("should hide the expected amount of an uncounted session from a blind manager", async () => {
        await render({
            isAdmin: false,
            today: { cash: null, uncountedSession: { ...uncounted, balance: null } },
        });

        expect(text()).toContain("Pascomptéedepuishier");
        expect(text()).not.toContain("12000F");
    });

    it("should show the counted amount, the gap and the reason once counted", async () => {
        await render({
            today: { cash: { ...openCash, status: "CLOSED", closedAt: "2026-11-10T19:00:00" } },
            session: detail({
                status: "CLOSED",
                theoretical_amount: 9500,
                actual_amount: 9000,
                difference: -500,
                closed_at: "2026-11-10T19:00:00",
                closing_note: "Erreur de monnaie",
            }),
        });

        expect(text()).toContain("Comptéeà19:00");
        expect(text()).toContain("Vousavezcompté9000F");
        expect(text()).toContain("Ilmanque500F");
        expect(text()).toContain("Ildevaityavoir9500F");
        expect(text()).toContain("Raison:Erreurdemonnaie");
        expect(buttons()).not.toContain("Compter la caisse");
        expect(buttons()).toContain("Rectifier le comptage");
    });

    it("should not let the manager correct a counting", async () => {
        await render({
            isAdmin: false,
            today: { cash: { ...openCash, status: "CLOSED", closedAt: "2026-11-10T19:00:00" } },
            session: detail({ status: "CLOSED", theoretical_amount: 9500, actual_amount: 9000 }),
        });

        expect(buttons()).not.toContain("Rectifier le comptage");
    });

    it("should say who counted the cash register and show who made each movement", async () => {
        await render({
            today: { cash: { ...openCash, status: "CLOSED", closedAt: "2026-11-10T19:00:00" } },
            session: detail({
                status: "CLOSED",
                theoretical_amount: 9500,
                actual_amount: 9000,
                closed_by_name: "Kevin Bakala",
            }),
        });

        expect(text()).toContain("ComptéparKevinBakala");
        expect(text()).not.toContain("Suividescaisses");
        expect(text()).toContain("·Adam");
    });

    it("should show an error with a retry button instead of a fake closed cash", async () => {
        await render({ failToday: true });

        expect(text()).toContain("Impossibledechargerl'étatdelacaisse.");
        expect(text()).not.toContain("Caissedujour");
        expect(buttons()).toContain("Réessayer");
    });

    it("should only show the figures offline, without any action", async () => {
        await render();

        TestBed.inject(NetworkService).online.set(false);
        await fixture.whenStable();

        expect(el.textContent).toContain("Consultation seulement");
        expect(el.querySelector(".quick")).toBeNull();
        expect(el.querySelector(".status .actions button")).toBeNull();
        expect(el.querySelector(".status")).not.toBeNull();
        TestBed.inject(NetworkService).online.set(true);
    });
});
