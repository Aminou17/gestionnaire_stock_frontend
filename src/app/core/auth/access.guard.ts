import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";

import { AuthService, isAccessClosed } from "./auth.service";

// Essai ou abonnement terminé, ou compte en trop en formule Solo : les pages de la boutique laissent place
// à l'écran qui explique la suite
export const accessGuard: CanActivateFn = () => {
    const access = inject(AuthService).access();
    return isAccessClosed(access) ? inject(Router).createUrlTree(["/access-ended"]) : true;
};
