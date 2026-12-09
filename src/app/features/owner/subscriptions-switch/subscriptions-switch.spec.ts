import { TestBed } from "@angular/core/testing";
import { of } from "rxjs";

import { ToastService } from "../../../shared/toast/toast.service";
import { OwnerShopService } from "../owner-shop.service";
import { SubscriptionsSwitch } from "./subscriptions-switch";

describe("SubscriptionsSwitch", () => {
    let enabled: boolean;

    // Jsdom ne connaît pas showModal : on imite l'ouverture et la fermeture
    beforeEach(() => {
        HTMLDialogElement.prototype.showModal = function () {
            this.setAttribute("open", "");
        };
        HTMLDialogElement.prototype.close = function () {
            this.removeAttribute("open");
            this.dispatchEvent(new Event("close"));
        };
    });

    let setSubscriptions: ReturnType<typeof vi.fn>;

    const render = async (startEnabled = false) => {
        enabled = startEnabled;
        setSubscriptions = vi.fn((value: boolean) => {
            enabled = value;
            return of({ enabled, changedAt: "2026-12-01T10:00:00.000Z" });
        });
        await TestBed.configureTestingModule({
            imports: [SubscriptionsSwitch],
            providers: [
                { provide: ToastService, useValue: { show: vi.fn() } },
                {
                    provide: OwnerShopService,
                    useValue: {
                        getSubscriptions: () =>
                            of({ enabled, changedAt: enabled ? "2026-12-01T10:00:00.000Z" : null }),
                        setSubscriptions,
                    },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(SubscriptionsSwitch);
        await fixture.whenStable();
        fixture.detectChanges();
        return { fixture, el: fixture.nativeElement as HTMLElement };
    };

    const row = (el: HTMLElement) => el.querySelector<HTMLButtonElement>("button.item")!;
    const dialog = (el: HTMLElement) => el.querySelector<HTMLDialogElement>("dialog")!;

    it("should say the shops work without paying while payments are off", async () => {
        const { el } = await render();

        expect(el.textContent).toContain("sans payer");
        expect(row(el).getAttribute("aria-checked")).toBe("false");
    });

    it("should ask to confirm with the password, and change nothing on cancel", async () => {
        const { el } = await render();

        row(el).click();
        expect(dialog(el).open).toBe(true);
        expect(dialog(el).textContent).toContain("Ouvrir les paiements ?");
        expect(dialog(el).textContent).toContain("Votre mot de passe");

        el.querySelector<HTMLButtonElement>("dialog .btn-outline")!.click();
        expect(dialog(el).open).toBe(false);
        expect(setSubscriptions).not.toHaveBeenCalled();
    });

    it("should send nothing without the password", async () => {
        const { fixture, el } = await render();

        row(el).click();
        fixture.componentInstance.confirm();
        fixture.detectChanges();

        expect(setSubscriptions).not.toHaveBeenCalled();
        expect(dialog(el).textContent).toContain("Entrez votre mot de passe");
    });

    it("should turn payments on once confirmed, then show them open", async () => {
        const { fixture, el } = await render();

        row(el).click();
        fixture.componentInstance.confirmPassword.set("secret");
        fixture.componentInstance.confirm();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(setSubscriptions).toHaveBeenCalledWith(true, "secret");
        expect(row(el).getAttribute("aria-checked")).toBe("true");
        expect(el.textContent).toContain("Ouvert");
    });

    it("should turn them off with the password too", async () => {
        const { fixture, el } = await render(true);

        row(el).click();
        expect(dialog(el).textContent).toContain("Couper les paiements ?");
        fixture.componentInstance.confirmPassword.set("secret");
        fixture.componentInstance.confirm();

        expect(setSubscriptions).toHaveBeenCalledWith(false, "secret");
    });
});
