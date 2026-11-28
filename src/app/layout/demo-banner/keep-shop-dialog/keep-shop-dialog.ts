import { HttpErrorResponse } from "@angular/common/http";
import {
    AfterViewInit,
    Component,
    ElementRef,
    computed,
    inject,
    output,
    signal,
    viewChild,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import {
    NonNullableFormBuilder,
    ReactiveFormsModule,
    ValidatorFn,
    Validators,
} from "@angular/forms";
import { Router } from "@angular/router";
import { catchError, of } from "rxjs";

import { AuthService } from "../../../core/auth/auth.service";
import { DemoAdditions, DemoService } from "../../../core/demo/demo.service";
import { PasswordHint } from "../../../features/auth/password-hint/password-hint";
import { countryForCode } from "../../../shared/country-codes";
import { Icon } from "../../../shared/icon/icon";
import { PhoneField } from "../../../shared/phone-field/phone-field";
import { splitPhone } from "../../../shared/phone";

// 8 à 15 chiffres avec l'indicatif, comme l'API (même règle que l'inscription)
const phoneLength: ValidatorFn = (control) => {
    const digits = String(control.value ?? "").replace(/\D/g, "");
    return !digits || (digits.length >= 8 && digits.length <= 15) ? null : { phone: true };
};

type Field = "shopName" | "adminName" | "phone" | "email" | "password";

// "2 produits avec leur stock, 1 client" : ce que le visiteur a ajouté lui-même
export function describeAdditions(additions: DemoAdditions | null) {
    if (!additions) return null;

    const parts = [
        [additions.products, "produit"],
        [additions.customers, "client"],
        [additions.categories, "catégorie"],
        [additions.suppliers, "fournisseur"],
    ]
        .filter(([count]) => (count as number) > 0)
        .map(([count, word]) => `${count} ${word}${(count as number) > 1 ? "s" : ""}`);

    // Le stock suit les produits, avec le bon accord : "1 produit avec son stock"
    if (additions.products > 0) {
        parts[0] += additions.products > 1 ? " avec leur stock" : " avec son stock";
    }

    return parts.length ? parts.join(", ") : null;
}

// La démonstration devient une vraie boutique : mêmes champs et mêmes règles que l'inscription
@Component({
    selector: "app-keep-shop-dialog",
    imports: [ReactiveFormsModule, Icon, PhoneField, PasswordHint],
    templateUrl: "./keep-shop-dialog.html",
    styleUrls: [
        "../../../shared/dialog/dialog.css",
        "../../../features/auth/auth-form.css",
        "./keep-shop-dialog.css",
    ],
})
export class KeepShopDialog implements AfterViewInit {
    private demo = inject(DemoService);
    private auth = inject(AuthService);
    private router = inject(Router);
    private fb = inject(NonNullableFormBuilder);

    closed = output<void>();

    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("box");

    form = this.fb.group({
        shopName: ["", [Validators.required, Validators.maxLength(80)]],
        adminName: ["", [Validators.required, Validators.maxLength(50)]],
        phone: ["", [Validators.required, phoneLength]],
        email: [
            "",
            [Validators.required, Validators.email, Validators.pattern(/^\S+@\S+\.\S{2,}$/)],
        ],
        password: ["", [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    });

    // Par défaut on garde ce que le visiteur a fait : c'est ce qu'il attend en cliquant ici
    keepAdditions = signal(true);

    // Nombre d'ajouts du visiteur, lu à l'ouverture
    protected info = toSignal(this.demo.info().pipe(catchError(() => of(null))), {
        initialValue: null,
    });
    protected additions = computed(() => describeAdditions(this.info()?.additions ?? null));

    protected defaultCode = "226";
    protected showPassword = signal(false);
    protected submitted = signal(false);
    protected loading = signal(false);
    protected error = signal<string | null>(null);

    // Piège à robots, comme à l'inscription
    protected website = signal("");
    private openedAt = Date.now();

    ngAfterViewInit() {
        this.dialog().nativeElement.showModal();
    }

    hasError(field: Field, code: string) {
        return this.submitted() && this.form.controls[field].hasError(code);
    }

    isInvalid(field: Field) {
        return this.submitted() && this.form.controls[field].invalid;
    }

    // Annuler, Échap ou un clic à côté : la démo continue, rien n'est perdu
    close() {
        if (this.loading()) return;
        this.dialog().nativeElement.close();
        this.closed.emit();
    }

    onCancel(event: Event) {
        event.preventDefault();
        this.close();
    }

    onBackdrop(event: MouseEvent) {
        if (event.target === this.dialog().nativeElement) this.close();
    }

    submit() {
        this.submitted.set(true);

        // Des espaces seuls passent Validators.required
        for (const field of ["shopName", "adminName"] as const) {
            const control = this.form.controls[field];
            control.setValue(control.value.trim());
        }

        if (this.form.invalid) return;

        this.loading.set(true);
        this.error.set(null);

        const { shopName, adminName, phone, email, password } = this.form.getRawValue();

        this.demo
            .keep({
                shopName,
                adminName,
                phone,
                country: countryForCode(splitPhone(phone, this.defaultCode).code),
                // L'API n'accepte que des emails en minuscules
                email: email.trim().toLowerCase(),
                password,
                keepAdditions: this.keepAdditions(),
                website: this.website(),
                elapsedMs: Date.now() - this.openedAt,
            })
            .subscribe({
                next: (result) => {
                    // La session de la démo est fermée par le serveur : on entre avec le code reçu
                    this.dialog().nativeElement.close();
                    this.closed.emit();
                    this.auth.endSession();
                    this.router.navigate(["/verify-email"], {
                        queryParams: { email: result.email },
                    });
                },
                error: (err: HttpErrorResponse) => {
                    this.loading.set(false);
                    this.error.set(
                        err.status === 0 || err.status >= 502
                            ? "Impossible de joindre le serveur. Vérifiez votre connexion."
                            : (err.error?.message ?? "Une erreur est survenue, réessayez."),
                    );
                },
            });
    }
}
