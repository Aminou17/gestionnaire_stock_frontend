// Après ng build : fabrique landing.html (index.html + page d'accueil déjà construite).
// Cloudflare le sert pour "/" seulement (voir public/_redirects) : Google lit le contenu sans JavaScript.
import fs from "node:fs";
import path from "node:path";

const dossier = path.resolve("dist/gestionnaire_stock_frontend/browser");
const corps = "prerender/landing-body.html";
const styles = "prerender/landing-styles.html";

if (!fs.existsSync(corps) || !fs.existsSync(styles)) {
    console.warn("Pas de prerender/ : landing.html non fabriqué (npm run prerender)");
    process.exit(0);
}

let html = fs.readFileSync(path.join(dossier, "index.html"), "utf8");
if (!html.includes("<app-root></app-root>")) {
    console.error("index.html ne contient pas <app-root></app-root>");
    process.exit(1);
}
html = html
    .replace("</head>", () => fs.readFileSync(styles, "utf8") + "\n</head>")
    .replace("<app-root></app-root>", () => fs.readFileSync(corps, "utf8"));
fs.writeFileSync(path.join(dossier, "landing.html"), html);
console.log("landing.html fabriqué");
