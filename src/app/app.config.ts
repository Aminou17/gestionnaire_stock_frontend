import {
    ApplicationConfig,
    LOCALE_ID,
    provideBrowserGlobalErrorListeners,
    isDevMode,
} from "@angular/core";
import { registerLocaleData } from "@angular/common";
import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { TitleStrategy, provideRouter, withInMemoryScrolling } from "@angular/router";
import localeFr from "@angular/common/locales/fr";

import { routes } from "./app.routes";
import { authInterceptor } from "./core/auth/auth.interceptor";
import { networkInterceptor } from "./core/offline/network.interceptor";
import { offlineCopyInterceptor } from "./core/offline/offline-copy.interceptor";
import { referrerInterceptor } from "./features/referrer/referrer.interceptor";
import { ShopTitleStrategy } from "./core/shop/shop-title-strategy";
import { provideServiceWorker } from "@angular/service-worker";

registerLocaleData(localeFr);

export const appConfig: ApplicationConfig = {
    providers: [
        provideBrowserGlobalErrorListeners(),
        provideRouter(routes, withInMemoryScrolling({ anchorScrolling: "enabled" })),
        // La copie hors ligne passe en premier : elle répond aussi quand le jeton ne peut pas être renouvelé
        provideHttpClient(
            withInterceptors([
                offlineCopyInterceptor,
                authInterceptor,
                referrerInterceptor,
                networkInterceptor,
            ]),
        ),
        { provide: LOCALE_ID, useValue: "fr" },
        { provide: TitleStrategy, useClass: ShopTitleStrategy },
        provideServiceWorker("ngsw-worker.js", {
            enabled: !isDevMode(),
            registrationStrategy: "registerWhenStable:30000",
        }),
    ],
};
