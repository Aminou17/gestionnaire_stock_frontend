// L'ancienne adresse boutiki.pages.dev renvoie vers caissoro.com, à la même page
if (location.hostname === "boutiki.pages.dev") {
    location.replace("https://caissoro.com" + location.pathname + location.search + location.hash);
}
