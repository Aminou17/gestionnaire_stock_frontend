import {
    HttpErrorResponse,
    HttpHeaders,
    HttpInterceptorFn,
    HttpResponse,
} from "@angular/common/http";
import { inject } from "@angular/core";
import { catchError, from, of, switchMap, tap, throwError } from "rxjs";

import { AuthService } from "../auth/auth.service";
import { isUnreachable } from "./network.interceptor";
import {
    OfflineCopiesService,
    bodyToCopy,
    copyKey,
    isPageContent,
    isReadable,
    readCopy,
    saveCopy,
} from "./offline-copies";

// En-tête ajouté aux réponses servies depuis l'appareil, avec la date de la copie
export const COPY_HEADER = "X-Offline-Copy";

// Pages de lecture (produits, clients, ventes, caisse, alertes) : la réponse reçue en ligne est gardée sur l'appareil,
// et ressortie quand le serveur ne répond pas. Les autres requêtes passent sans rien changer.
export const offlineCopyInterceptor: HttpInterceptorFn = (req, next) => {
    if (!isReadable(req)) return next(req);

    const auth = inject(AuthService);
    const copies = inject(OfflineCopiesService);
    const user = auth.user();
    // Session non mémorisée (ordinateur partagé) : rien ne reste sur l'appareil après la fermeture
    if (!user || !auth.isRemembered()) return next(req);

    const key = copyKey(user.id, req);

    return next(req).pipe(
        tap((event) => {
            if (!(event instanceof HttpResponse) || event.status !== 200) return;

            // Déconnexion ou changement de compte pendant la requête : la réponse n'est plus à lui
            if (auth.user()?.id !== user.id) return;

            void saveCopy(key, bodyToCopy(req, event.body));
        }),
        catchError((error: HttpErrorResponse) => {
            if (!isUnreachable(error.status)) return throwError(() => error);

            return from(readCopy(key)).pipe(
                switchMap((copy) => {
                    // Jamais ouverte avec internet : la page affiche son état "hors ligne"
                    if (!copy) return throwError(() => error);

                    if (isPageContent(req)) copies.markShown(copy.savedAt);
                    return of(
                        new HttpResponse({
                            status: 200,
                            body: copy.body,
                            url: req.urlWithParams,
                            headers: new HttpHeaders({ [COPY_HEADER]: copy.savedAt }),
                        }),
                    );
                }),
            );
        }),
    );
};
