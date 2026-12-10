import { DatePipe } from "@angular/common";
import { Component, computed, input, model, signal } from "@angular/core";

import { isoDay } from "../usage-days";
import {
    lastMonth,
    lastPeriod,
    Period,
    periodDays,
    periodProblem,
    samePeriod,
    thisMonth,
} from "../period";

// Périodes toutes faites ; « Dates précises » ouvre deux champs de date
// (long : le libellé de la liste déroulante de la version courte)
const PRESETS: { key: string; label: string; long: string; make: () => Period }[] = [
    { key: "7", label: "7 jours", long: "7 derniers jours", make: () => lastPeriod(7) },
    { key: "30", label: "30 jours", long: "30 derniers jours", make: () => lastPeriod(30) },
    { key: "month", label: "Ce mois", long: "Ce mois-ci", make: () => thisMonth() },
    { key: "last-month", label: "Mois dernier", long: "Mois dernier", make: () => lastMonth() },
    { key: "90", label: "90 jours", long: "90 derniers jours", make: () => lastPeriod(90) },
];

// Choix de la période des statistiques du propriétaire : quelques boutons, ou deux dates exactes
@Component({
    selector: "app-period-picker",
    imports: [DatePipe],
    templateUrl: "./period-picker.html",
    styleUrl: "./period-picker.css",
    host: { "[class.compact]": "compact()" },
})
export class PeriodPicker {
    period = model.required<Period>();
    // Une liste déroulante au lieu des boutons, pour un en-tête de page léger
    compact = input(false);

    protected presets = PRESETS;
    protected today = isoDay(new Date());

    // Les champs de date restent ouverts tant que le propriétaire ne reprend pas un bouton
    custom = signal(false);
    from = signal("");
    to = signal("");
    problem = signal<string | null>(null);

    // Le bouton qui correspond à la période, s'il y en a un
    selected = computed(() =>
        this.custom()
            ? "custom"
            : (PRESETS.find((p) => samePeriod(p.make(), this.period()))?.key ?? "custom"),
    );

    days = computed(() => periodDays(this.period()));

    choose(preset: (typeof PRESETS)[number]) {
        this.custom.set(false);
        this.problem.set(null);
        this.period.set(preset.make());
    }

    // Choix dans la liste déroulante de la version courte
    pick(key: string) {
        const preset = PRESETS.find((p) => p.key === key);
        if (preset) this.choose(preset);
        else this.openCustom();
    }

    openCustom() {
        this.custom.set(true);
        this.from.set(this.period().from);
        this.to.set(this.period().to);
    }

    apply(from: string, to: string) {
        this.from.set(from);
        this.to.set(to);

        const problem = periodProblem({ from, to });
        this.problem.set(problem);
        if (!problem) this.period.set({ from, to });
    }
}
