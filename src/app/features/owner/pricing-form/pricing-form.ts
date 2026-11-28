import { HttpErrorResponse } from "@angular/common/http";
import { Component, computed, effect, inject, signal } from "@angular/core";
import { rxResource, toSignal } from "@angular/core/rxjs-interop";
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";

import {
    DURATIONS,
    Duration,
    NOTE_MAX,
    OwnerPricing,
    PAYEE_MAX,
    PRICE_MAX,
    PRICE_MIN,
    Pricing,
    Prices,
    Saving,
    savingBadge,
    savingOf,
} from "../../../core/pricing/pricing";
import { AmountInput } from "../../../shared/amount-input/amount-input";
import { Icon } from "../../../shared/icon/icon";
import { PhoneField } from "../../../shared/phone-field/phone-field";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ToastService } from "../../../shared/toast/toast.service";
import { OwnerShopService } from "../owner-shop.service";

// Un prix en francs : entier, entre les bornes de l'API (le champ ne laisse taper que des chiffres)
const priceRules = (min: number) => [
    Validators.required,
    Validators.min(min),
    Validators.max(PRICE_MAX),
    Validators.pattern(/^\d+$/),
];

// La formule unique : trois durées, le supplément par boutique, et comment payer à la main.
// Un seul bouton Enregistrer pour tout.
@Component({
    selector: "app-pricing-form",
    imports: [ReactiveFormsModule, AmountInput, Icon, PhoneField, FcfaPipe],
    templateUrl: "./pricing-form.html",
    styleUrl: "./pricing-form.css",
})
export class PricingForm {
    private owner = inject(OwnerShopService);
    private fb = inject(NonNullableFormBuilder);
    private toast = inject(ToastService);

    protected durations = DURATIONS;
    protected priceMin = PRICE_MIN;
    protected priceMax = PRICE_MAX;
    protected payeeMax = PAYEE_MAX;
    protected noteMax = NOTE_MAX;

    pricing = rxResource({ stream: () => this.owner.getPricing() });

    form = this.fb.group({
        month: [0, priceRules(PRICE_MIN)],
        quarter: [0, priceRules(PRICE_MIN)],
        year: [0, priceRules(PRICE_MIN)],
        extraShop: [0, priceRules(0)],
        orangeMoney: [""],
        moov: [""],
        payee: ["", Validators.maxLength(PAYEE_MAX)],
        note: ["", Validators.maxLength(NOTE_MAX)],
    });

    saving = signal(false);
    error = signal<string | null>(null);

    // Les valeurs tapées, pour les calculs affichés en direct
    private values = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

    private prices = computed<Prices>(() => {
        const v = this.values();
        return {
            month: Number(v.month) || 0,
            quarter: Number(v.quarter) || 0,
            year: Number(v.year) || 0,
            extraShop: Number(v.extraShop) || 0,
        };
    });

    constructor() {
        // Le formulaire reprend ce qui est enregistré, à l'ouverture et après chaque enregistrement
        effect(() => {
            if (this.pricing.hasValue()) this.fill(this.pricing.value());
        });
    }

    private fill(pricing: OwnerPricing) {
        this.form.reset({
            ...pricing.prices,
            orangeMoney: pricing.payment.orangeMoney ?? "",
            moov: pricing.payment.moov ?? "",
            payee: pricing.payment.payee ?? "",
            note: pricing.payment.note ?? "",
        });
    }

    // Sous le prix de 3 mois et d'un an : le prix par mois et l'économie
    savingFor(duration: Duration) {
        return savingOf(this.prices(), duration);
    }

    // "17 % de moins · 2 mois offerts"
    savingText(saving: Saving) {
        const free = savingBadge(saving);
        const percent = `${saving.percent} % de moins`;
        return saving.freeMonths >= 1 ? `${percent} · ${free}` : percent;
    }

    invalid(name: keyof typeof this.form.controls) {
        const control = this.form.controls[name];
        return control.invalid && (control.touched || control.dirty);
    }

    // Ce que lira une boutique à l'étape 1 du paiement
    preview = computed(() => {
        const v = this.values();
        const ways = [
            v.orangeMoney ? `Orange Money au ${v.orangeMoney}` : null,
            v.moov ? `Moov au ${v.moov}` : null,
        ].filter(Boolean);

        return ways.length > 0 ? ways.join(", ou ") : null;
    });

    noteLength = computed(() => (this.values().note ?? "").length);

    // Revient à ce qui est enregistré
    cancel() {
        if (this.pricing.hasValue()) this.fill(this.pricing.value());
        this.error.set(null);
    }

    save() {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        const v = this.form.getRawValue();
        const body: Pricing = {
            prices: {
                month: Number(v.month),
                quarter: Number(v.quarter),
                year: Number(v.year),
                extraShop: Number(v.extraShop),
            },
            payment: { orangeMoney: v.orangeMoney, moov: v.moov, payee: v.payee, note: v.note },
        };

        this.saving.set(true);
        this.error.set(null);

        this.owner.setPricing(body).subscribe({
            next: (saved) => {
                this.saving.set(false);
                this.pricing.set(saved);
                this.toast.show("Prix et paiement enregistrés");
            },
            error: (err: HttpErrorResponse) => {
                this.saving.set(false);
                this.error.set(err.error?.message ?? "Impossible d'enregistrer. Réessayez.");
            },
        });
    }
}
