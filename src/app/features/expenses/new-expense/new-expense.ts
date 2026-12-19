import { HttpErrorResponse } from "@angular/common/http";
import { Component, DestroyRef, computed, inject, signal } from "@angular/core";
import { rxResource, takeUntilDestroyed } from "@angular/core/rxjs-interop";

import { AuthService } from "../../../core/auth/auth.service";
import { resizeReceipt } from "../../../shared/receipt-resizer";
import { getBackLink } from "../../../core/back-link";
import { CashMovementService } from "../../../core/cash/cash-movement.service";
import { CashSessionService } from "../../../core/cash/cash-session.service";
import { EXPENSE_CATEGORIES, expenseCategory } from "../../../core/cash/expense-look";
import { PageHeader } from "../../../layout/page-header/page-header";
import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { ToastService } from "../../../shared/toast/toast.service";

// Exemples de précision selon le motif choisi
const PLACEHOLDERS: Record<string, string> = {
    SUPPLIES: "Ex: Sachets et rouleau de ticket",
    TRANSPORT: "Ex: Taxi pour livrer un client",
    FOOD: "Ex: Déjeuner de l'équipe",
    SALARY: "Ex: Avance sur salaire de Moussa",
    BILLS: "Ex: Facture d'électricité de novembre",
    REPAIR: "Ex: Réparation de la porte",
    OTHER: "Ex: Dépense exceptionnelle",
};

import { BackLink, injectGoBack } from "../../../shared/back-link/back-link";
@Component({
    selector: "app-new-expense",
    imports: [BackLink, PageHeader, Icon, FcfaPipe],
    templateUrl: "./new-expense.html",
    styleUrl: "./new-expense.css",
})
export class NewExpense {
    private movements = inject(CashMovementService);
    private cashService = inject(CashSessionService);
    protected auth = inject(AuthService);
    private toast = inject(ToastService);
    private destroyRef = inject(DestroyRef);

    protected back = getBackLink("/expenses", "Dépenses");
    private goBack = injectGoBack();
    protected categories = EXPENSE_CATEGORIES;
    protected quickAmounts = [500, 1000, 2000, 5000];

    amount = signal<number | null>(null);
    // Pas de motif choisi d'office : une dépense mal classée fausserait le relevé
    category = signal<string | null>(null);
    receipt = signal<string | null>(null);
    receiptError = signal<string | null>(null);
    reason = signal("");
    // La note est facultative : repliée derrière un lien
    showNote = signal(false);
    // Payé avec l'argent du tiroir (par défaut) ou de la poche du propriétaire
    fromCash = signal(true);
    saving = signal(false);
    error = signal<string | null>(null);
    // Les messages de champ ne s'affichent qu'après un premier essai
    tried = signal(false);

    // La dépense sort du tiroir de sa propre caisse du jour (elle s'ouvre toute seule)
    today = rxResource({ stream: () => this.cashService.getToday() });
    cash = computed(() => (this.today.hasValue() ? this.today.value().cash : null));

    chosen = computed(() => expenseCategory(this.category()));
    placeholder = computed(() => PLACEHOLDERS[this.category() ?? ""] ?? "");

    openNote() {
        this.showNote.set(true);
        setTimeout(() => document.getElementById("expense-reason")?.focus());
    }

    amountValid = computed(() => {
        const amount = this.amount();
        return amount !== null && Number.isInteger(amount) && amount >= 1;
    });

    // Solde du tiroir après la dépense, quand il est connu
    balanceAfter = computed(() => {
        const balance = this.cash()?.balance;
        const amount = this.amount();
        if (balance === null || balance === undefined || !this.amountValid()) return null;
        return balance - amount!;
    });

    // Un tiroir ne contient jamais moins que rien
    drawerNow = computed(() => Math.max(0, this.cash()?.balance ?? 0));
    drawerAfter = computed(() => Math.max(0, this.balanceAfter() ?? this.drawerNow()));

    // Le tiroir ne suffit pas : le reste vient de la poche du propriétaire (le serveur peut le dire aussi)
    private serverMissing = signal<number | null>(null);
    missing = computed(() => {
        if (!this.fromCash()) return null;
        const balance = this.cash()?.balance;
        if (balance !== null && balance !== undefined && this.amountValid()) {
            const gap = this.amount()! - Math.max(0, balance);
            if (gap > 0) return gap;
        }
        return this.serverMissing();
    });

    async onReceipt(event: Event) {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        input.value = "";
        if (!file) return;

        this.receiptError.set(null);
        try {
            this.receipt.set(await resizeReceipt(file));
        } catch (err) {
            this.receiptError.set((err as Error).message);
        }
    }

    // Le montant se lit avec l'espace des milliers pendant la saisie : 12 500
    protected amountText = computed(() => {
        const amount = this.amount();
        return amount === null
            ? ""
            : new Intl.NumberFormat("fr-FR").format(amount).replace(/\u202f/g, "\u00a0");
    });

    onAmount(value: string) {
        this.serverMissing.set(null);
        const digits = value.replace(/\D/g, "");
        this.amount.set(digits ? Number(digits) : null);
    }

    setFromCash(value: boolean) {
        this.serverMissing.set(null);
        this.fromCash.set(value);
    }

    addAmount(value: number) {
        this.serverMissing.set(null);
        this.amount.set((this.amount() ?? 0) + value);
    }

    submit() {
        if (this.saving()) return;
        this.tried.set(true);
        if (!this.amountValid() || !this.category()) return;

        if (!this.auth.isAdmin() && this.fromCash() && this.missing() !== null) {
            this.error.set("La dépense dépasse le solde disponible dans la caisse.");
            this.today.reload();
            return;
        }

        this.saving.set(true);
        this.error.set(null);

        this.movements
            .create(
                "EXPENSE",
                this.amount()!,
                this.category()!,
                this.reason().trim(),
                this.receipt(),
                this.auth.isAdmin() && this.missing() !== null,
                this.auth.isAdmin() ? this.fromCash() : true,
            )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.saving.set(false);
                    this.toast.show("Dépense enregistrée");
                    // Le formulaire quitte l'historique : la touche retour ne le rouvre pas
                    this.goBack(this.back.link);
                },
                error: (err: HttpErrorResponse) => {
                    this.saving.set(false);
                    // Le tiroir a bougé entre-temps : on montre ce qui manque avant de redemander
                    if (err.status === 409 && err.error?.code === "CASH_SHORT") {
                        this.serverMissing.set(
                            Number.isInteger(err.error.missing) ? err.error.missing : null,
                        );
                        this.today.reload();
                        return;
                    }
                    this.error.set(err.error?.message ?? "Impossible d'enregistrer la dépense.");
                    if (err.status === 409) this.today.reload();
                },
            });
    }
}
