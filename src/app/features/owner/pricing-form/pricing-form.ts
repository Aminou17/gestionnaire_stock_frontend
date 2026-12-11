import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, computed, effect, inject, signal, viewChild } from "@angular/core";
import { rxResource, toSignal } from "@angular/core/rxjs-interop";
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";

import {
    DURATIONS,
    Duration,
    OwnerPricing,
    PRICE_MAX,
    PRICE_MIN,
    PLANS,
    PlanPrices,
    Prices,
    Saving,
    savingBadge,
    savingOf,
} from "../../../core/pricing/pricing";
import { AmountInput } from "../../../shared/amount-input/amount-input";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";
import { ToastService } from "../../../shared/toast/toast.service";
import { OwnerShopService } from "../owner-shop.service";
import { PasswordConfirm } from "../password-confirm/password-confirm";

// Un prix en francs : entier, entre les bornes de l'API (le champ ne laisse taper que des chiffres)
const priceRules = (min: number) => [
    Validators.required,
    Validators.min(min),
    Validators.max(PRICE_MAX),
    Validators.pattern(/^\d+$/),
];

type PriceKey = "solo_month" | "solo_year" | "boutique_month" | "boutique_year";

interface PriceRow {
    key: PriceKey;
    plan: keyof Prices;
    duration: Duration;
}

// Une ligne par prix, rangées par formule
const GROUPS = PLANS.map((plan) => {
    const group = plan.key === "SOLO" ? "solo" : "boutique";
    return {
        label: plan.label,
        pitch: plan.pitch,
        rows: DURATIONS.map((duration): PriceRow => ({
            key: `${group}_${duration.key}`,
            plan: group,
            duration,
        })),
    };
});

const ROWS = GROUPS.flatMap((group) => group.rows);

const labelOf = (row: PriceRow) =>
    `${row.plan === "solo" ? "Solo" : "Boutique"}, ${row.duration.label}`;

// Les prix des deux formules, au mois et à l'année. Enregistrer montre ce qui change et redemande le mot de passe.
@Component({
    selector: "app-pricing-form",
    imports: [ReactiveFormsModule, AmountInput, FcfaPipe, ShopDatePipe, PasswordConfirm],
    templateUrl: "./pricing-form.html",
    styleUrls: ["../../../shared/dialog/dialog.css", "./pricing-form.css"],
})
export class PricingForm {
    private owner = inject(OwnerShopService);
    private fb = inject(NonNullableFormBuilder);
    private toast = inject(ToastService);

    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");
    private password = viewChild.required(PasswordConfirm);

    protected groups = GROUPS;
    protected priceMin = PRICE_MIN;
    protected priceMax = PRICE_MAX;

    pricing = rxResource({ stream: () => this.owner.getPricing() });

    form = this.fb.group({
        solo_month: [0, priceRules(PRICE_MIN)],
        solo_year: [0, priceRules(PRICE_MIN)],
        boutique_month: [0, priceRules(PRICE_MIN)],
        boutique_year: [0, priceRules(PRICE_MIN)],
    });

    saving = signal(false);
    error = signal<string | null>(null);
    confirmPassword = signal("");

    // Les valeurs tapées, pour les calculs affichés en direct
    private values = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

    private prices = computed<Prices>(() => {
        const v = this.values();
        return {
            solo: { month: Number(v.solo_month) || 0, year: Number(v.solo_year) || 0 },
            boutique: { month: Number(v.boutique_month) || 0, year: Number(v.boutique_year) || 0 },
        };
    });

    // Boutique coûte au moins autant que Solo, pour chaque durée (même règle que l'API)
    cheaperBoutique = computed(() => {
        const { solo, boutique } = this.prices();
        return boutique.month < solo.month || boutique.year < solo.year;
    });

    // Ce qui change par rapport aux prix enregistrés, montré avant de confirmer
    changes = computed(() => {
        if (!this.pricing.hasValue()) return [];
        const before = this.pricing.value().prices;
        const after = this.prices();

        return ROWS.filter(
            (row) => before[row.plan][row.duration.key] !== after[row.plan][row.duration.key],
        ).map((row) => ({
            label: labelOf(row),
            before: before[row.plan][row.duration.key],
            after: after[row.plan][row.duration.key],
        }));
    });

    constructor() {
        // Le formulaire reprend ce qui est enregistré, à l'ouverture et après chaque enregistrement
        effect(() => {
            if (this.pricing.hasValue()) this.fill(this.pricing.value());
        });
    }

    private fill(pricing: OwnerPricing) {
        const { solo, boutique } = pricing.prices;
        this.form.reset({
            solo_month: solo.month,
            solo_year: solo.year,
            boutique_month: boutique.month,
            boutique_year: boutique.year,
        });
    }

    // Sous le prix d'un an : le prix par mois et l'économie
    savingFor(row: PriceRow) {
        const prices: PlanPrices = this.prices()[row.plan];
        return savingOf(prices, row.duration);
    }

    // "17 % de moins · 2 mois offerts"
    savingText(saving: Saving) {
        const free = savingBadge(saving);
        const percent = `${saving.percent} % de moins`;
        return saving.freeMonths >= 1 ? `${percent} · ${free}` : percent;
    }

    invalid(name: PriceKey) {
        const control = this.form.controls[name];
        return control.invalid && (control.touched || control.dirty);
    }

    // Revient à ce qui est enregistré
    cancel() {
        if (this.pricing.hasValue()) this.fill(this.pricing.value());
    }

    ask() {
        if (this.form.invalid || this.cheaperBoutique()) {
            this.form.markAllAsTouched();
            return;
        }
        if (this.changes().length === 0) {
            this.form.markAsPristine();
            return;
        }

        this.error.set(null);
        this.password().reset();
        this.dialog().nativeElement.showModal();
        this.password().focus();
    }

    close() {
        if (!this.saving()) this.dialog().nativeElement.close();
    }

    onCancel(event: Event) {
        if (this.saving()) event.preventDefault();
    }

    confirm() {
        const password = this.confirmPassword();
        if (!password) {
            this.error.set("Entrez votre mot de passe.");
            return;
        }
        if (!this.pricing.hasValue()) return;

        this.saving.set(true);
        this.error.set(null);

        // Les numéros de paiement à la main ne se règlent plus ici : ils sont renvoyés tels quels
        const payment = this.pricing.value().payment;

        this.owner.setPricing({ prices: this.prices(), payment }, password).subscribe({
            next: (saved) => {
                this.saving.set(false);
                this.dialog().nativeElement.close();
                this.pricing.set(saved);
                this.toast.show("Nouveaux prix enregistrés");
            },
            error: (err: HttpErrorResponse) => {
                this.saving.set(false);
                this.error.set(err.error?.message ?? "Impossible d'enregistrer. Réessayez.");
            },
        });
    }
}
