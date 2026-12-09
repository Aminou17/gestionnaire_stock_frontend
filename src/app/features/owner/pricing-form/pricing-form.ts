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

type PriceKey = keyof Prices;

const LABELS: Record<PriceKey, string> = {
    month: "1 mois",
    quarter: "3 mois",
    year: "1 an",
    extraShop: "Boutique en plus",
};

// Les prix de la formule unique. Enregistrer montre ce qui change et redemande le mot de passe.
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

    protected durations = DURATIONS;
    protected priceMin = PRICE_MIN;
    protected priceMax = PRICE_MAX;

    pricing = rxResource({ stream: () => this.owner.getPricing() });

    form = this.fb.group({
        month: [0, priceRules(PRICE_MIN)],
        quarter: [0, priceRules(PRICE_MIN)],
        year: [0, priceRules(PRICE_MIN)],
        extraShop: [0, priceRules(0)],
    });

    saving = signal(false);
    error = signal<string | null>(null);
    confirmPassword = signal("");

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

    // Ce qui change par rapport aux prix enregistrés, montré avant de confirmer
    changes = computed(() => {
        if (!this.pricing.hasValue()) return [];
        const before = this.pricing.value().prices;
        const after = this.prices();

        return (Object.keys(LABELS) as PriceKey[])
            .filter((key) => before[key] !== after[key])
            .map((key) => ({ label: LABELS[key], before: before[key], after: after[key] }));
    });

    constructor() {
        // Le formulaire reprend ce qui est enregistré, à l'ouverture et après chaque enregistrement
        effect(() => {
            if (this.pricing.hasValue()) this.fill(this.pricing.value());
        });
    }

    private fill(pricing: OwnerPricing) {
        this.form.reset({ ...pricing.prices });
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

    invalid(name: PriceKey) {
        const control = this.form.controls[name];
        return control.invalid && (control.touched || control.dirty);
    }

    // Revient à ce qui est enregistré
    cancel() {
        if (this.pricing.hasValue()) this.fill(this.pricing.value());
    }

    ask() {
        if (this.form.invalid) {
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
