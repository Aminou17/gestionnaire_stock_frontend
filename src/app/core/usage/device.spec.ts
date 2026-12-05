import { deviceType, isInstalledApp } from "./device";

// Une fausse fenêtre : seulement ce que lisent les deux fonctions
const fakeWindow = (options: {
    ua?: string;
    width?: number;
    touch?: number;
    standalone?: boolean;
    referrer?: string;
}) =>
    ({
        navigator: {
            userAgent: options.ua ?? "Mozilla/5.0 (X11; Linux x86_64)",
            maxTouchPoints: options.touch ?? 0,
        },
        innerWidth: options.width ?? 1366,
        matchMedia: () => ({ matches: options.standalone ?? false }),
        document: { referrer: options.referrer ?? "" },
    }) as unknown as Window;

describe("device", () => {
    it("should recognize a phone, a tablet and a computer", () => {
        expect(
            deviceType(fakeWindow({ ua: "Mozilla/5.0 (Linux; Android 14) Mobile Safari" })),
        ).toBe("phone");
        expect(deviceType(fakeWindow({ ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)" }))).toBe(
            "phone",
        );
        expect(
            deviceType(fakeWindow({ ua: "Mozilla/5.0 (Linux; Android 14; SM-X200) Safari" })),
        ).toBe("tablet");
        expect(deviceType(fakeWindow({ ua: "Mozilla/5.0 (iPad; CPU OS 17_0)" }))).toBe("tablet");
        expect(deviceType(fakeWindow({}))).toBe("desktop");
    });

    it("should fall back on the screen width when the browser says nothing", () => {
        expect(deviceType(fakeWindow({ width: 390 }))).toBe("phone");
        expect(deviceType(fakeWindow({ width: 800, touch: 5 }))).toBe("tablet");
        expect(deviceType(fakeWindow({ width: 800 }))).toBe("desktop");
    });

    it("should know when Caissoro is opened as an installed app", () => {
        expect(isInstalledApp(fakeWindow({}))).toBe(false);
        expect(isInstalledApp(fakeWindow({ standalone: true }))).toBe(true);
        expect(isInstalledApp(fakeWindow({ referrer: "android-app://com.caissoro.app" }))).toBe(
            true,
        );
    });
});
