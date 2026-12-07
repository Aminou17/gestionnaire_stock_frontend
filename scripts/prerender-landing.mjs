// À lancer à la main (npm run prerender) après un changement de la page d'accueil, puis à commiter.
// Enregistre dans prerender/ le contenu de la page d'accueil et ses styles, une fois affichée dans Chrome.
// Au build, build-landing.mjs s'en sert pour fabriquer landing.html : Cloudflare n'a pas besoin de Chrome.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import puppeteer from "puppeteer-core";

const dossier = path.resolve("dist/gestionnaire_stock_frontend/browser");
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const types = {
    ".js": "text/javascript",
    ".css": "text/css",
    ".html": "text/html",
    ".json": "application/json",
    ".woff2": "font/woff2",
    ".png": "image/png",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".webmanifest": "application/manifest+json",
};

// Petit serveur local : toute adresse sans fichier renvoie index.html, comme sur Cloudflare
const serveur = http.createServer((req, res) => {
    const chemin = decodeURIComponent(req.url.split("?")[0]);
    let fichier = path.join(dossier, chemin);
    if (!fichier.startsWith(dossier) || !fs.existsSync(fichier) || fs.statSync(fichier).isDirectory()) {
        fichier = path.join(dossier, "index.html");
    }
    res.setHeader("Content-Type", types[path.extname(fichier)] || "application/octet-stream");
    fs.createReadStream(fichier).pipe(res);
});
await new Promise((ok) => serveur.listen(0, ok));
const port = serveur.address().port;

const navigateur = await puppeteer.launch({ executablePath: chrome, args: ["--no-sandbox"] });
try {
    const page = await navigateur.newPage();
    await page.setViewport({ width: 1366, height: 850 });
    // Pas de service worker : la page doit être construite à partir de zéro
    await page.goto(`http://localhost:${port}/`, { waitUntil: "networkidle0" });
    await page.waitForSelector("app-root h1", { timeout: 20000 });
    const { corps, styles } = await page.evaluate(() => ({
        corps: document.querySelector("app-root").outerHTML,
        // Styles ajoutés par Angular pendant l'exécution (ceux du fichier index.html sont déjà dans la page)
        styles: [...document.head.querySelectorAll("style")].map((s) => s.outerHTML).join("\n"),
    }));
    fs.mkdirSync("prerender", { recursive: true });
    fs.writeFileSync("prerender/landing-body.html", corps);
    fs.writeFileSync("prerender/landing-styles.html", styles);
    console.log(`prerender/ écrit (${Math.round((corps.length + styles.length) / 1024)} ko)`);
} finally {
    await navigateur.close();
    serveur.close();
}
