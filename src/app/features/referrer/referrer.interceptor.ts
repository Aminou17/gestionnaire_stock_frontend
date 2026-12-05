import { HttpErrorResponse, HttpInterceptorFn } from "@angular/common/http";
import { inject } from "@angular/core";
import { Router } from "@angular/router";
import { catchError, throwError } from "rxjs";

import { API_URL } from "../../core/api.config";
import { ReferrerAuthService } from "./referrer-auth.service";

const BASE = `${API_URL}/referrer/`;
// Connexion, mot de passe et vérification du code à l'inscription : sans jeton
const PUBLIC = /\/referrer\/(auth\/|code-check)/;

// Les requêtes de l'espace démarcheur partent avec le jeton du démarcheur, jamais celui d'une boutique
export const referrerInterceptor: HttpInterceptorFn = (req, next) => {
    if (!req.url.startsWith(BASE) || PUBLIC.test(req.url)) return next(req);

    const auth = inject(ReferrerAuthService);
    const router = inject(Router);
    const token = auth.token();
    const sent = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

    return next(sent).pipe(
        catchError((error: HttpErrorResponse) => {
            // Jeton expiré (12 heures) ou mot de passe changé ailleurs
            if (error.status === 401) auth.logout();

            if (error.status === 403 && error.error?.code === "RULES_NOT_ACCEPTED") {
                router.navigate(["/referrer/rules"]);
            }

            return throwError(() => error);
        }),
    );
};
