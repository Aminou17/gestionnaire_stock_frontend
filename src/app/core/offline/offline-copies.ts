import { HttpRequest } from "@angular/common/http";
import { Injectable, inject, signal } from "@angular/core";
import { NavigationStart, Router } from "@angular/router";
import { filter } from "rxjs";

import { API_URL } from "../api.config";
import { dbClear, dbDelete, dbGet, dbSet } from "./local-db";

// Copie de la dernière réponse d'une page de lecture, pour la relire sans internet
export interface OfflineCopy {
    savedAt: string;
    body: unknown;
}

interface IndexEntry {
    key: string;
    savedAt: string;
}

const STORE = "copies";
const INDEX = "index";

// Au-delà, les copies les plus anciennes sont effacées : l'appareil ne se remplit pas
export const MAX_COPIES = 150;

// Seules ces lectures sont gardées : ce que les pages de consultation affichent déjà, plus l'en-tête du ticket.
// Jamais l'historique des actions, les réglages, les employés ni les exports.
const READABLE = [
    /^\/products$/,
    /^\/products\/\d+$/,
    /^\/categories$/,
    /^\/categories\/\d+$/,
    /^\/customers$/,
    /^\/customers\/\d+$/,
    /^\/customers\/\d+\/(sales|payments)$/,
    /^\/sales$/,
    /^\/sales\/\d+$/,
    /^\/shop-settings$/,
    /^\/sales-settings$/,
    /^\/dashboard\/summary$/,
    /^\/cash_sessions\/\d+$/,
    /^\/low-stock-alerts$/,
    /^\/cash_movements$/,
    /^\/cash_movements\/\d+$/,
    /^\/cash_movements\/expenses\/summary$/,
    /^\/reports\/balance$/,
    /^\/suppliers$/,
    /^\/suppliers\/\d+$/,
    /^\/stock_entries$/,
    /^\/stock_movements$/,
    /^\/inventories$/,
    /^\/inventories\/\d+$/,
];

// Pages proposées quand une page n'a pas de copie ; data : la lecture qui permet de l'afficher
const PAGES = [
    { path: "/products", data: "/products", label: "Produits" },
    { path: "/customers", data: "/customers", label: "Clients" },
    { path: "/sales", data: "/sales", label: "Ventes" },
    { path: "/cash", data: "/dashboard/summary", label: "Caisse" },
    { path: "/alerts", data: "/low-stock-alerts", label: "Alertes" },
    { path: "/expenses", data: "/cash_movements/expenses/summary", label: "Dépenses" },
    { path: "/admin", data: "/reports/balance", label: "Gains" },
    { path: "/suppliers", data: "/suppliers", label: "Fournisseurs" },
    { path: "/stock-entries", data: "/stock_entries", label: "Entrées de stock" },
    { path: "/inventories", data: "/inventories", label: "Inventaires" },
];

const pathOf = (url: string) => url.slice(API_URL.length).split("?")[0];

export function isReadable(req: HttpRequest<unknown>) {
    if (req.method !== "GET" || !req.url.startsWith(API_URL)) return false;

    const path = pathOf(req.url);

    // Une recherche tapée n'est pas gardée : les places vont aux pages vraiment consultées
    if (req.params.get("search")) return false;

    return READABLE.some((rule) => rule.test(path));
}

// Chargés par toutes les pages (nom de la boutique, catégories, alertes de la cloche) : leur copie ne
// fait pas annoncer "données du …", seul le contenu de la page le fait
const SHARED = ["/shop-settings", "/sales-settings", "/categories", "/low-stock-alerts"];

export function isPageContent(req: HttpRequest<unknown>) {
    return !SHARED.includes(pathOf(req.url));
}

// Le résumé sert à la caisse : le bénéfice, la valeur du stock et le crédit ne restent pas sur l'appareil
export function bodyToCopy(req: HttpRequest<unknown>, body: unknown) {
    if (pathOf(req.url) !== "/dashboard/summary") return body;

    return {
        ...(body as object),
        stockValue: null,
        todayProfit: null,
        todayMargin: null,
        totalCredit: null,
    };
}

// Une copie par compte : un employé ne relit jamais ce que l'admin a vu. Un compte n'appartient qu'à
// une boutique, donc la clé sépare aussi les boutiques ; et une nouvelle connexion efface tout.
export function copyKey(userId: number, req: HttpRequest<unknown>) {
    return `${userId}:${req.urlWithParams.slice(API_URL.length)}`;
}

// Les écritures passent l'une après l'autre : l'index reste juste quand plusieurs réponses arrivent ensemble
let queue: Promise<unknown> = Promise.resolve();

function inTurn<T>(task: () => Promise<T>) {
    const run = queue.then(task, task);
    queue = run.catch(() => {});
    return run;
}

export function saveCopy(key: string, body: unknown) {
    return inTurn(async () => {
        const savedAt = new Date().toISOString();
        const index = (await dbGet<IndexEntry[]>(STORE, INDEX)) ?? [];
        const kept = [{ key, savedAt }, ...index.filter((entry) => entry.key !== key)];

        for (const old of kept.splice(MAX_COPIES)) await dbDelete(STORE, old.key);

        await dbSet(STORE, key, { savedAt, body } satisfies OfflineCopy);
        await dbSet(STORE, INDEX, kept);
    });
}

export function readCopy(key: string) {
    return dbGet<OfflineCopy>(STORE, key);
}

// Déconnexion ou autre compte : plus rien ne reste sur l'appareil
export function clearCopies() {
    return inTurn(() => dbClear(STORE));
}

async function copiedKeys() {
    const index = (await dbGet<IndexEntry[]>(STORE, INDEX)) ?? [];
    return index.map((entry) => entry.key);
}

// Date des données affichées hors ligne, pour le bandeau ; remise à zéro à chaque changement de page
@Injectable({ providedIn: "root" })
export class OfflineCopiesService {
    readonly shownAt = signal<string | null>(null);

    private path = "";

    constructor() {
        inject(Router)
            .events.pipe(filter((event) => event instanceof NavigationStart))
            .subscribe((event) => {
                // Un filtre change seulement les paramètres de l'adresse : on reste sur la même page
                const path = event.url.split("?")[0];
                if (path !== this.path) this.shownAt.set(null);
                this.path = path;
            });
    }

    // Plusieurs copies sur une page : on annonce la plus ancienne
    markShown(savedAt: string) {
        const current = this.shownAt();
        if (!current || savedAt < current) this.shownAt.set(savedAt);
    }

    // Données déjà en mémoire relues par une page : la copie dit de quand elles datent
    async showDateOf(userId: number, dataPath: string) {
        const copy = await readCopy(`${userId}:${dataPath}`);
        if (copy) this.markShown(copy.savedAt);
    }

    // Pages de ce compte qu'on peut ouvrir sans internet
    async availablePages(userId: number) {
        const prefix = `${userId}:`;
        const paths = (await copiedKeys())
            .filter((key) => key.startsWith(prefix))
            .map((key) => key.slice(prefix.length).split("?")[0]);

        return PAGES.filter((page) => paths.includes(page.data)).map(({ path, label }) => ({
            path,
            label,
        }));
    }
}
