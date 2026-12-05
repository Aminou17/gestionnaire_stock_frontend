import { HttpErrorResponse } from "@angular/common/http";

// Le message de l'API quand il y en a un (envoi d'e-mail impossible, code faux) ; sinon le réseau
export function serverMessage(
    err: HttpErrorResponse,
    fallback = "Une erreur est survenue, réessayez.",
) {
    if (typeof err.error?.message === "string") return err.error.message;
    if (err.status === 0 || err.status >= 502) {
        return "Impossible de joindre le serveur. Vérifiez votre connexion.";
    }
    return fallback;
}
