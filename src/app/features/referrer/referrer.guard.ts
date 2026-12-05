import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { catchError, map, of } from "rxjs";

import { ReferrerAuthService } from "./referrer-auth.service";

export const referrerGuard: CanActivateFn = () => {
    const auth = inject(ReferrerAuthService);
    return auth.isLoggedIn() ? true : inject(Router).createUrlTree(["/referrer/login"]);
};

// Déjà connecté : la page de connexion mène directement à l'accueil
export const referrerGuestGuard: CanActivateFn = () => {
    const auth = inject(ReferrerAuthService);
    return auth.isLoggedIn() ? inject(Router).createUrlTree(["/referrer"]) : true;
};

// Les pages de l'espace attendent que les règles soient acceptées
export const referrerRulesGuard: CanActivateFn = () => {
    const auth = inject(ReferrerAuthService);
    const router = inject(Router);
    const profile = auth.profile();

    if (profile) return profile.rulesAccepted ? true : router.createUrlTree(["/referrer/rules"]);

    return auth.loadProfile().pipe(
        map((p) => (p.rulesAccepted ? true : router.createUrlTree(["/referrer/rules"]))),
        // 401 : l'intercepteur déconnecte ; sinon une page d'erreur serait pire que l'accueil vide
        catchError(() => of(auth.isLoggedIn() ? true : router.createUrlTree(["/referrer/login"]))),
    );
};
