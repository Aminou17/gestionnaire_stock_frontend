import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";

import { ToastService } from "../../../shared/toast/toast.service";
import { MailSettings, MailSettingsService } from "../mail-settings.service";
import { MailSettingsPage } from "./mail-settings";

describe("MailSettingsPage", () => {
    let save: ReturnType<typeof vi.fn>;

    // Jsdom ne connaît pas showModal : on imite l'ouverture et la fermeture
    beforeEach(() => {
        HTMLDialogElement.prototype.showModal = function () {
            this.setAttribute("open", "");
        };
        HTMLDialogElement.prototype.close = function () {
            this.removeAttribute("open");
        };
    });

    async function render(settings: MailSettings) {
        save = vi.fn(() =>
            of({
                ...settings,
                gmailUser: "envoi@exemple.com",
                hasPassword: true,
                activeSource: "database",
                sender: "envoi@exemple.com",
            }),
        );
        await TestBed.configureTestingModule({
            imports: [MailSettingsPage],
            providers: [
                provideRouter([]),
                { provide: ToastService, useValue: { show: vi.fn() } },
                {
                    provide: MailSettingsService,
                    useValue: { get: () => of(settings), save, remove: vi.fn(), sendTest: vi.fn() },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(MailSettingsPage);
        await fixture.whenStable();
        fixture.detectChanges();
        return fixture;
    }

    const none: MailSettings = {
        gmailUser: null,
        hasPassword: false,
        unreadable: false,
        updatedAt: null,
        activeSource: "none",
        sender: null,
    };

    it("should warn that no e-mail leaves while nothing is set", async () => {
        const fixture = await render(none);

        expect(fixture.nativeElement.textContent).toContain("Aucun e-mail ne part");
    });

    it("should show that Brevo sends first, and keep Gmail as a backup", async () => {
        const fixture = await render({
            ...none,
            activeSource: "brevo",
            sender: "contact@exemple.com",
        });
        const text = fixture.nativeElement.textContent;

        expect(text).toContain("contact@exemple.com");
        expect(text).toContain("par Brevo");
        expect(text).toContain("Secours");
    });

    it("should ask for the app password when none is saved", async () => {
        const fixture = await render(none);
        fixture.componentInstance.form.setValue({
            gmailUser: "envoi@gmail.com",
            gmailPassword: "",
        });
        await fixture.componentInstance.save();

        expect(save).not.toHaveBeenCalled();
        expect(fixture.componentInstance.message()?.ok).toBe(false);
    });

    it("should refuse an app password that is not 16 letters", async () => {
        const fixture = await render(none);
        fixture.componentInstance.form.setValue({
            gmailUser: "envoi@gmail.com",
            gmailPassword: "1234",
        });
        await fixture.componentInstance.save();

        expect(save).not.toHaveBeenCalled();
    });

    it("should save the address with its password once the owner password is given", async () => {
        const fixture = await render(none);
        const el = fixture.nativeElement as HTMLElement;
        fixture.componentInstance.form.setValue({
            gmailUser: " envoi@gmail.com ",
            gmailPassword: "abcd efgh ijkl mnop",
        });

        const done = fixture.componentInstance.save();
        fixture.detectChanges();
        expect(el.querySelector("dialog")?.open).toBe(true);

        const password = el.querySelector<HTMLInputElement>("dialog input")!;
        password.value = "secret";
        password.dispatchEvent(new Event("input"));
        el.querySelector<HTMLFormElement>("dialog form")!.dispatchEvent(new Event("submit"));
        await done;

        expect(save).toHaveBeenCalledWith("envoi@gmail.com", "abcd efgh ijkl mnop", "secret");
    });
});
