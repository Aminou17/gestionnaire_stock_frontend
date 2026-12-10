import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from "@angular/router";
import { BehaviorSubject, of } from "rxjs";

import { OwnerAnnouncement } from "../../../core/announcements/announcement.model";
import { AnnouncementService } from "../../../core/announcements/announcement.service";
import { HelpRequest } from "../../../core/help/help.model";
import { HelpService } from "../../../core/help/help.service";
import { SupportThread, SupportThreadDetail } from "../../../core/support/support.model";
import { SupportService } from "../../../core/support/support.service";
import { OwnerInbox } from "./owner-inbox";

const thread = (overrides: Partial<SupportThread> = {}): SupportThread => ({
    id: 1,
    subject: "Problème de caisse",
    status: "OPEN",
    owner_unread: true,
    user_unread: false,
    created_at: "2026-11-16T09:00:00.000Z",
    updated_at: "2026-11-16T09:00:00.000Z",
    last_message: "La caisse ne s'ouvre pas",
    shop_id: 3,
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
            body: "La caisse ne s'ouvre pas",
            created_at: "2026-11-16T09:00:00.000Z",
        },
    ],
};

const request: HelpRequest = {
    id: 4,
    name: "Adam Traoré",
    email: "adam@exemple.com",
    shop_name: null,
    reason: "login",
    message: "Je n'arrive plus à me connecter.",
    status: "OPEN",
    reply: null,
    replied_at: null,
    created_at: "2026-11-22T10:00:00.000Z",
};

const announcement: OwnerAnnouncement = {
    id: 7,
    subject: "Nouvelle caisse",
    body: "La caisse est plus rapide.",
    action: null,
    audience: "ALL",
    send_at: "2026-11-28T10:00:00.000Z",
    scheduled: false,
    total: 8,
    received: 5,
    read: 3,
    replied: 1,
};

describe("OwnerInbox", () => {
    let support: Record<string, ReturnType<typeof vi.fn>>;
    let help: Record<string, ReturnType<typeof vi.fn>>;
    let announcements: Record<string, ReturnType<typeof vi.fn>>;
    let query: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

    const render = async (params: Record<string, string> = {}, threads = [thread()]) => {
        query = new BehaviorSubject(convertToParamMap(params));

        support = {
            getOwnerThreads: vi.fn(() => of(threads)),
            getThread: vi.fn(() => of(detail)),
            sendMessage: vi.fn(() => of({})),
            setStatus: vi.fn(() => of({})),
            refreshUnread: vi.fn(),
        };
        help = {
            getRequests: vi.fn(() => of([request])),
            getRequest: vi.fn(() => of(request)),
            reply: vi.fn(() => of({ ...request, status: "CLOSED" })),
            setStatus: vi.fn(() => of({})),
            refreshOpen: vi.fn(),
        };
        announcements = {
            getSent: vi.fn(() => of([announcement])),
            getOne: vi.fn(() => of({ ...announcement, recipients: [] })),
            cancel: vi.fn(() => of(undefined)),
        };

        await TestBed.configureTestingModule({
            imports: [OwnerInbox],
            providers: [
                provideRouter([{ path: "owner/support", children: [] }]),
                { provide: SupportService, useValue: { ...support, unread: signal(2) } },
                { provide: HelpService, useValue: { ...help, open: signal(1) } },
                { provide: AnnouncementService, useValue: announcements },
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: { queryParamMap: query.value },
                        queryParamMap: query.asObservable(),
                    },
                },
            ],
        }).compileComponents();

        const fixture = TestBed.createComponent(OwnerInbox);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        return fixture;
    };

    const text = (el: Element) => el.textContent!.replace(/\s+/g, " ").trim();

    beforeEach(() => {
        // Ordinateur par défaut : la liste et le détail côte à côte
        // Les écouteurs aussi, car ce faux matchMedia reste en place pour les tests suivants
        window.matchMedia = vi.fn(() => ({
            matches: false,
            addEventListener: () => {},
            removeEventListener: () => {},
        })) as unknown as typeof window.matchMedia;
    });

    it("montre les trois onglets avec les non lus et les demandes à traiter", async () => {
        const fixture = await render();
        const tabs = Array.from(fixture.nativeElement.querySelectorAll(".tab")).map((tab) =>
            text(tab as Element),
        );

        expect(tabs).toEqual(["Boutiques 2", "Sans compte 1", "Annonces"]);
    });

    it("charge d'abord les conversations à traiter des boutiques", async () => {
        const fixture = await render();
        const row = fixture.nativeElement.querySelector(".row") as HTMLElement;

        expect(support["getOwnerThreads"]).toHaveBeenCalledWith("open", 1);
        expect(text(row)).toContain("Chez Fatou");
        expect(text(row)).toContain("Problème de caisse");
        expect(row.classList).toContain("unread");
    });

    it("le filtre Non lus s'écrit dans l'adresse", async () => {
        const fixture = await render();
        const navigate = vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);
        const chip = Array.from(fixture.nativeElement.querySelectorAll(".chip")).find((c) =>
            text(c as Element).includes("Non lus"),
        ) as HTMLElement;

        chip.click();

        expect(navigate).toHaveBeenCalledWith(["/owner/support"], {
            queryParams: { onglet: null, filtre: "non-lus", id: null },
            replaceUrl: true,
        });
    });

    it("l'onglet Sans compte liste les demandes du formulaire d'aide", async () => {
        const fixture = await render({ onglet: "sans-compte" });

        expect(help["getRequests"]).toHaveBeenCalledWith("OPEN", 1);
        expect(text(fixture.nativeElement)).toContain("Adam Traoré");
        expect(text(fixture.nativeElement)).not.toContain("Non lus");
    });

    it("l'onglet Annonces liste les annonces avec le bouton Nouvelle annonce", async () => {
        const fixture = await render({ onglet: "annonces" });
        const el = fixture.nativeElement as HTMLElement;

        expect(announcements["getSent"]).toHaveBeenCalledWith(1);
        expect(text(el)).toContain("8 boutiques · lue par 3");
        expect(el.querySelector("a[href='/owner/announcements/new']")).not.toBeNull();
    });

    it("l'ancienne adresse ?onglet=envoyes ouvre les annonces", async () => {
        await render({ onglet: "envoyes" });

        expect(announcements["getSent"]).toHaveBeenCalled();
    });

    it("propose Voir plus quand la page est pleine", async () => {
        const many = Array.from({ length: 30 }, (_, i) => thread({ id: i + 1 }));
        const fixture = await render({}, many);
        const more = fixture.nativeElement.querySelector(".more") as HTMLButtonElement;

        more.click();

        expect(support["getOwnerThreads"]).toHaveBeenCalledWith("open", 2);
    });

    it("ouvre la conversation choisie et éteint sa pastille", async () => {
        const fixture = await render({ id: "1" });
        const el = fixture.nativeElement as HTMLElement;

        expect(support["getThread"]).toHaveBeenCalledWith("owner", 1);
        expect(el.querySelector(".row.active")).not.toBeNull();
        expect(el.querySelector(".row.unread")).toBeNull();
        expect(text(el)).toContain("La caisse ne s'ouvre pas");
    });

    it("Traité range la conversation et ouvre la suivante", async () => {
        const fixture = await render({ id: "1" }, [thread(), thread({ id: 2 })]);
        const navigate = vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);
        const done = Array.from(fixture.nativeElement.querySelectorAll("button")).find((b) =>
            text(b as Element).includes("Traité"),
        ) as HTMLButtonElement;

        done.click();

        expect(support["setStatus"]).toHaveBeenCalledWith(1, "CLOSED");
        expect(navigate).toHaveBeenCalledWith(["/owner/support"], {
            queryParams: { onglet: null, filtre: null, id: 2 },
            replaceUrl: true,
        });
    });

    it("la réponse à une demande sans compte part par e-mail", async () => {
        const fixture = await render({ onglet: "sans-compte", id: "4" });
        const box = fixture.nativeElement.querySelector(
            "app-reply-box textarea",
        ) as HTMLTextAreaElement;

        box.value = "Bonjour, votre accès est rétabli.";
        box.dispatchEvent(new Event("input"));
        fixture.detectChanges();
        (fixture.nativeElement.querySelector(".send") as HTMLButtonElement).click();

        expect(help["reply"]).toHaveBeenCalledWith(4, "Bonjour, votre accès est rétabli.");
    });
});
