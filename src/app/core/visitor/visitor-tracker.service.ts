import { DOCUMENT } from "@angular/common";
import { Injectable, effect, inject } from "@angular/core";
import { NavigationEnd, Router } from "@angular/router";
import { filter } from "rxjs";

import { API_URL } from "../api.config";
import { AuthService } from "../auth/auth.service";

type VisitKind = "page" | "demo" | "shop_created" | "login" | "partner_signup";

interface Geo {
    country: string | null;
    region: string | null;
    city: string | null;
}

const VISITOR_KEY = "visitor_id";
// Posé dans le navigateur du propriétaire du logiciel : ses propres visites ne comptent pas
const STAFF_KEY = "visitor_staff";
const GEO_KEY = "visitor_geo";

// Pages de l'espace partenaire une fois connecté : ce n'est plus un visiteur
const PRIVATE_PATH = /^\/referrer\/(?!login|signup|forgot-password|verify-email|set-password)/;

// Mesure d'audience du site public, comme les grands outils : un identifiant tiré au hasard
// dans ce navigateur, les pages ouvertes et les étapes (démonstration, boutique créée, connexion).
// La ville vient de Cloudflare, d'après l'adresse réseau : aucune autorisation n'est demandée.
@Injectable({ providedIn: "root" })
export class VisitorTracker {
    private router = inject(Router);
    private auth = inject(AuthService);
    private document = inject(DOCUMENT);

    private last = "";
    private first = true;
    private geo: Promise<Geo | null> | null = null;

    constructor() {
        // Chaque session ouverte est une étape du visiteur qui vient de ce navigateur
        effect(() => {
            const opened = this.auth.sessionOpened();
            if (!opened) return;

            if (this.auth.isOwner()) {
                this.storage()?.setItem(STAFF_KEY, "1");
                return;
            }
            void this.send(opened.kind, null, this.auth.token);
        });
    }

    start() {
        this.router.events
            .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
            .subscribe((event) => this.page(event.urlAfterRedirects));
    }

    // Étape notée par une page : inscription de partenaire envoyée
    event(kind: VisitKind) {
        void this.send(kind, null, null);
    }

    private page(url: string) {
        // Une fois connecté, la boutique est suivie par ses propres compteurs
        if (this.auth.isLoggedIn()) return;

        const path = url.split(/[?#]/)[0] || "/";
        if (path === this.last || PRIVATE_PATH.test(path)) return;
        this.last = path;

        void this.send("page", path, null);
    }

    private async send(kind: VisitKind, path: string | null, token: string | null) {
        const storage = this.storage();
        const view = this.document.defaultView;
        if (!storage || !view || storage.getItem(STAFF_KEY)) return;

        const body: Record<string, unknown> = {
            visitorId: this.visitorId(storage),
            kind,
            path,
            geo: await this.location(),
            language: view.navigator.language,
            screen: `${view.screen.width}x${view.screen.height}`,
        };

        // La provenance et la campagne ne se lisent qu'à l'arrivée sur le site
        if (this.first) {
            this.first = false;
            body["referrer"] = this.document.referrer || null;
            const query = new URLSearchParams(view.location.search);
            body["utm"] = {
                source: query.get("utm_source"),
                medium: query.get("utm_medium"),
                campaign: query.get("utm_campaign"),
            };
        }

        const headers: Record<string, string> = { "content-type": "application/json" };
        if (token) headers["authorization"] = `Bearer ${token}`;

        // keepalive : la page vue part même si le visiteur ferme l'onglet tout de suite
        view.fetch(`${API_URL}/visits`, {
            method: "POST",
            headers,
            body: JSON.stringify(body),
            keepalive: true,
        }).catch(() => undefined);
    }

    private storage() {
        try {
            return this.document.defaultView?.localStorage ?? null;
        } catch {
            return null;
        }
    }

    private visitorId(storage: Storage) {
        let id = storage.getItem(VISITOR_KEY);
        if (!id) {
            id = crypto.randomUUID();
            storage.setItem(VISITOR_KEY, id);
        }
        return id;
    }

    // Lue une fois par session ; en local, /geo n'existe pas et la ville reste inconnue
    private location() {
        this.geo ??= this.readLocation();
        return this.geo;
    }

    private async readLocation(): Promise<Geo | null> {
        const session = this.document.defaultView?.sessionStorage;
        const saved = session?.getItem(GEO_KEY);
        if (saved) return saved === "none" ? null : (JSON.parse(saved) as Geo);

        try {
            const res = await fetch("/geo", { headers: { accept: "application/json" } });
            const geo =
                res.ok && res.headers.get("content-type")?.includes("json")
                    ? ((await res.json()) as Geo)
                    : null;
            session?.setItem(GEO_KEY, geo ? JSON.stringify(geo) : "none");
            return geo;
        } catch {
            return null;
        }
    }
}
