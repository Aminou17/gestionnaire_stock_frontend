import { TestBed } from "@angular/core/testing";
import { ActivatedRoute, provideRouter, Router } from "@angular/router";
import { of } from "rxjs";

import { AnnouncementService } from "../../core/announcements/announcement.service";
import { AuthService } from "../../core/auth/auth.service";
import { SupportThread, SupportThreadDetail } from "../../core/support/support.model";
import { SupportService } from "../../core/support/support.service";
import { SupportInbox } from "./support-inbox";

const thread = (overrides: Partial<SupportThread> = {}): SupportThread => ({
    id: 1,
    subject: "Problème de caisse",
    status: "OPEN",
    owner_unread: true,
    user_unread: false,
    created_at: "2026-11-16T09:00:00.000Z",
    updated_at: "2026-11-16T09:00:00.000Z",
    last_message: "Bonjour, la caisse ne s'ouvre pas",
    shop_name: "Chez Fatou",
    user_name: "Fatou Ouédraogo",
    user_email: "fatou@exemple.com",
    ...overrides,
});

const detail: SupportThreadDetail = {
    ...thread(),
    messages: [
        {
            id: 1,
            sender: "user",
            body: "Bonjour, la caisse ne s'ouvre pas",
            created_at: "2026-11-16T09:00:00.000Z",
        },
        {
            id: 2,
            sender: "owner",
            body: "Essayez de recharger la page",
            created_at: "2026-11-16T09:05:00.000Z",
        },
    ],
};

describe("SupportInbox", () => {
    let service: Record<string, ReturnType<typeof vi.fn>>;

    const render = async (
        data: Record<string, unknown>,
        id: string | null = null,
        tab: string | null = null,
        query: Record<string, string> = {},
    ) => {
        const param = (key: string) => (key === "onglet" ? tab : (query[key] ?? null));
        service = {
            getThreads: vi.fn(() =>
                of([thread(), thread({ id: 2, status: "CLOSED", subject: "Ancienne question" })]),
            ),
            getThread: vi.fn(() => of(detail)),
            createThread: vi.fn(() => of(thread({ id: 9 }))),
            sendMessage: vi.fn(() => of({})),
            setStatus: vi.fn(() => of({})),
            refreshUnread: vi.fn(),
            unread: vi.fn(() => 0),
        };

        await TestBed.configureTestingModule({
            imports: [SupportInbox],
            providers: [
                provideRouter([]),
                { provide: SupportService, useValue: service },
                {
                    provide: AnnouncementService,
                    useValue: { unread: () => 2, getSent: () => of([]) },
                },
                {
                    provide: AuthService,
                    useValue: {
                        user: () => ({ id: 1, name: "Fatou", role: "admin", firstName: "Fatou" }),
                        isOwner: () => false,
                        isAdmin: () => true,
                        roleLabel: () => "Administrateur",
                    },
                },
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            data,
                            paramMap: { get: () => id },
                            queryParamMap: { get: param },
                        },
                        paramMap: of({ get: () => id }),
                        queryParamMap: of({ get: param }),
                    },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(SupportInbox);
        await fixture.whenStable();
        fixture.detectChanges();
        return fixture;
    };

    it("réunit les nouvelles et les conversations de l'administrateur dans la même boîte", async () => {
        const fixture = await render({ side: "user" });
        const tabs = fixture.nativeElement.querySelector("app-message-tabs");

        expect(tabs.textContent).toContain("Annonces");
        expect(tabs.textContent).toContain("Mes conversations");
    });

    it("liste seulement les conversations en cours au départ", async () => {
        const fixture = await render({ side: "user" });
        const text = fixture.nativeElement.textContent;

        expect(text).toContain("Problème de caisse");
        expect(text).not.toContain("Ancienne question");
    });

    it("l'utilisateur voit le bouton Écrire", async () => {
        const user = await render({ side: "user" });
        expect(user.nativeElement.textContent).toContain("Écrire");
    });

    it("affiche les messages de la conversation ouverte", async () => {
        const fixture = await render({ side: "user" }, "1");
        const text = fixture.nativeElement.textContent;

        expect(service["getThread"]).toHaveBeenCalledWith("user", 1);
        expect(text).toContain("Essayez de recharger la page");
        expect(text).toContain("Support");
    });

    it("envoie une réponse puis vide le champ", async () => {
        const fixture = await render({ side: "user" }, "1");
        const inbox = fixture.componentInstance as unknown as {
            reply: { set: (v: string) => void; (): string };
            sendReply: () => void;
        };

        inbox.reply.set("  Merci, c'est réglé  ");
        inbox.sendReply();

        expect(service["sendMessage"]).toHaveBeenCalledWith("user", 1, "Merci, c'est réglé");
        expect(inbox.reply()).toBe("");
    });

    it("ne crée pas de conversation sans sujet ni message", async () => {
        const fixture = await render({ side: "user", compose: true });
        const inbox = fixture.componentInstance as unknown as { createThread: () => void };

        inbox.createThread();

        expect(service["createThread"]).not.toHaveBeenCalled();
    });

    it("préremplit le sujet et le message venus de l'adresse", async () => {
        const fixture = await render({ side: "user", compose: true }, null, null, {
            sujet: "Paiement de l'abonnement",
            message: "J'ai payé 5 000 F pour 1 mois",
        });
        fixture.detectChanges();
        await fixture.whenStable();
        const el = fixture.nativeElement as HTMLElement;

        expect((el.querySelector("input[name='subject']") as HTMLInputElement).value).toBe(
            "Paiement de l'abonnement",
        );
        expect((el.querySelector("textarea[name='message']") as HTMLTextAreaElement).value).toBe(
            "J'ai payé 5 000 F pour 1 mois",
        );
    });

    it("crée la conversation puis l'ouvre", async () => {
        const fixture = await render({ side: "user", compose: true });
        const router = TestBed.inject(Router);
        const navigate = vi.spyOn(router, "navigate").mockResolvedValue(true);
        const inbox = fixture.componentInstance as unknown as {
            subject: { set: (v: string) => void };
            newMessage: { set: (v: string) => void };
            createThread: () => void;
        };

        inbox.subject.set("Question");
        inbox.newMessage.set("Bonjour");
        inbox.createThread();

        expect(service["createThread"]).toHaveBeenCalledWith("Question", "Bonjour");
        expect(navigate).toHaveBeenCalledWith(["/support", 9], { replaceUrl: true });
    });

    it("l'administrateur d'une boutique n'a pas l'onglet Sans compte", async () => {
        const fixture = await render({ side: "user" });

        expect(fixture.nativeElement.textContent).not.toContain("Sans compte");
    });
});
