import { TestBed } from "@angular/core/testing";

import { ToastService } from "./toast.service";

describe("ToastService", () => {
    afterEach(() => vi.useRealTimers());

    it("should show a message, replace it, then hide it after a while", () => {
        vi.useFakeTimers();
        const toast = TestBed.inject(ToastService);

        toast.show("Produit ajouté");
        toast.show("Produit enregistré");
        expect(toast.message()).toBe("Produit enregistré");

        vi.advanceTimersByTime(3000);
        expect(toast.message()).toBeNull();
    });
});

describe("ToastService with an action", () => {
    it("should run the action once and close the message", () => {
        const toast = TestBed.inject(ToastService);
        const run = vi.fn();

        toast.show("Ce produit sera effacé avec la démo.", 8000, { label: "Garder", run });
        expect(toast.action()?.label).toBe("Garder");

        toast.runAction();

        expect(run).toHaveBeenCalledTimes(1);
        expect(toast.message()).toBeNull();
        expect(toast.action()).toBeNull();
    });
});
