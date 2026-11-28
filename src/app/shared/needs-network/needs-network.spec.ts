import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";

import { NetworkService } from "../../core/offline/network.service";
import { ToastService } from "../toast/toast.service";
import { NEEDS_NETWORK, NeedsNetwork } from "./needs-network";

@Component({
    imports: [NeedsNetwork],
    template: `
        <button
            type="button"
            title="Modifier le client"
            appNeedsNetwork
            (click)="clicks = clicks + 1"
        >
            Modifier
        </button>
    `,
})
class Host {
    clicks = 0;
}

describe("NeedsNetwork", () => {
    async function render() {
        const fixture = TestBed.createComponent(Host);
        await fixture.whenStable();
        const button = fixture.nativeElement.querySelector("button") as HTMLButtonElement;
        return { fixture, button };
    }

    it("should let the action run with internet", async () => {
        const { fixture, button } = await render();

        button.click();

        expect(fixture.componentInstance.clicks).toBe(1);
        expect(button.classList).not.toContain("needs-network");
        expect(button.title).toBe("Modifier le client");
    });

    it("should grey the button and explain why instead of running the action offline", async () => {
        const { fixture, button } = await render();
        TestBed.inject(NetworkService).markUnreachable();
        await fixture.whenStable();

        button.click();

        expect(fixture.componentInstance.clicks).toBe(0);
        expect(button.classList).toContain("needs-network");
        expect(button.getAttribute("aria-disabled")).toBe("true");
        expect(button.title).toBe(NEEDS_NETWORK);
        expect(TestBed.inject(ToastService).message()).toBe(NEEDS_NETWORK);
    });

    it("should give back the original tooltip when the network returns", async () => {
        const { fixture, button } = await render();
        const network = TestBed.inject(NetworkService);

        network.markUnreachable();
        await fixture.whenStable();
        network.markReachable();
        await fixture.whenStable();

        expect(button.title).toBe("Modifier le client");
        expect(button.hasAttribute("aria-disabled")).toBe(false);
    });
});
