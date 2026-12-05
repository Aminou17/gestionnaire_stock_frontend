// Ce que l'on dit de l'appareil au propriétaire : son type et si Caissoro y est installé. Rien d'autre.
export type DeviceType = "phone" | "tablet" | "desktop";

// D'abord le navigateur (user-agent), sinon la largeur de l'écran
export const deviceType = (win: Window = window): DeviceType => {
    const ua = win.navigator.userAgent;

    if (/ipad|tablet/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) return "tablet";
    if (/mobi|iphone|android/i.test(ua)) return "phone";

    if (win.innerWidth < 600) return "phone";
    return win.innerWidth < 1024 && win.navigator.maxTouchPoints > 0 ? "tablet" : "desktop";
};

// Ouvert comme une application : icône de l'écran d'accueil, ou appli Android (TWA)
export const isInstalledApp = (win: Window = window) =>
    win.matchMedia?.("(display-mode: standalone)").matches === true ||
    (win.navigator as Navigator & { standalone?: boolean }).standalone === true ||
    win.document.referrer.startsWith("android-app://");
