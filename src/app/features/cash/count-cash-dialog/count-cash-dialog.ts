import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, computed, inject, output, signal, viewChild } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import {
    FormControl,
    NonNullableFormBuilder,
    ReactiveFormsModule,
    Validators,
} from "@angular/forms";

import { CashRules, CashSession } from "../../../core/cash/cash.model";
import { CashSessionService } from "../../../core/cash/cash-session.service";
import { AuthService } from "../../../core/auth/auth.service";
import { SaleOutboxService } from "../../../core/offline/sale-outbox.service";
import { Icon } from "../../../shared/icon/icon";
import { FcfaPipe } from "../../../shared/pipes/fcfa.pipe";
import { AmountInput } from "../../../shared/amount-input/amount-input";
import { ShopDatePipe } from "../../../shared/pipes/shop-date.pipe";

// Ce qu'il faut savoir pour ouvrir la fenêtre
export interface CountTarget {
    // Attendu dans le tiroir ; null quand le comptage est à l'aveugle
    expected: number | null;
    // Caisse précise (jour passé non compté, ou comptage à rectifier) ; sans id : la caisse du jour
    sessionId?: number;
    // YYYY-MM-DD, pour dire de quelle journée il s'agit
    sessionDate?: string;
    // Fond gardé pour demain (réglages de la caisse)
    rules?: CashRules;
    // Rectifier : le montant compté la première fois, rappelé et déjà saisi
    previous?: number | null;
}

// Raisons d'écart les plus courantes : un tap suffit, on peut toujours écrire autre chose
export const GAP_REASONS = [
    "Erreur de monnaie",
    "Vente pas enregistrée",
    "Dépense pas notée",
    "Je ne sais pas",
];

@Component({
    selector: "app-count-cash-dialog",
    imports: [ShopDatePipe, Icon, ReactiveFormsModule, FcfaPipe, AmountInput],
    templateUrl: "./count-cash-dialog.html",
    styleUrls: ["../../../shared/dialog/dialog.css", "./count-cash-dialog.css"],
})
export class CountCashDialog {
    private cash = inject(CashSessionService);
    // Des ventes faites sans internet et pas encore envoyées fausseraient le solde attendu
    protected outbox = inject(SaleOutboxService);
    private fb = inject(NonNullableFormBuilder);

    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");

    // Émis quand la caisse vient d'être comptée
    counted = output();

    form = this.fb.group({
        // Vide au départ : pas de 0 à effacer avant de taper
        actualAmount: new FormControl<number | null>(null, {
            validators: [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)],
        }),
        closingNote: ["", [Validators.maxLength(300)]],
    });

    private auth = inject(AuthService);
    protected isOwner = this.auth.isAdmin;
    protected reasons = GAP_REASONS;

    // Fond des réglages, seulement pour sa caisse du jour
    keep = computed(() =>
        this.target().sessionId === undefined ? (this.target().rules?.drawerFloat ?? null) : null,
    );

    // Ce qui part chez le propriétaire : l'argent compté au-delà du fond ; null s'il n'y a rien à remettre
    handOver = computed(() => {
        const keep = this.keep();
        const typed = this.typed();
        if (keep === null || !this.edited() || typed === null || this.form.controls.actualAmount.invalid)
            return null;
        const rest = Number(typed) - keep;
        return rest > 0 ? rest : null;
    });

    target = signal<CountTarget>({ expected: null });
    cashDate = computed(() => {
        const sessionDate = this.target().sessionDate;
        return sessionDate ? `${sessionDate}T12:00:00` : new Date();
    });
    // La session renvoyée par le serveur : affichée comme résultat
    result = signal<CashSession | null>(null);
    mobileMoneyTotal = signal<number | null>(null);
    showMobileMoney = signal(false);
    mobileMoneyError = signal(false);
    private mobileMoneyRequest = 0;
    saving = signal(false);
    error = signal<string | null>(null);
    // Écart connu avant d'enregistrer : la raison est obligatoire
    reasonMissing = signal(false);

    // Après le comptage : écart sans raison, on la demande tout de suite
    reasonControl = new FormControl("", { nonNullable: true, validators: [Validators.maxLength(300)] });
    askReason = computed(() => {
        const done = this.result();
        return (
            !!done &&
            done.difference !== null &&
            done.difference !== 0 &&
            !done.closing_note
        );
    });
    reasonSaved = signal(false);

    // L'écart ne s'affiche qu'une fois le montant saisi, pas sur le champ vide
    protected edited = signal(false);
    private typed = toSignal(this.form.controls.actualAmount.valueChanges, { initialValue: null });

    blind = computed(() => this.target().expected === null);

    // L'admin qui donne la raison à la place d'un vendeur lit le prénom de celui qui a compté
    countedBy = computed(() => {
        const done = this.result();
        if (!done?.closed_by || done.closed_by === this.auth.user()?.id) return "Vous avez compté";
        const first = done.closed_by_name?.trim().split(/\s+/)[0];
        return first ? `${first} a compté` : "Compté";
    });

    // Écart prévu avant d'enregistrer, quand le solde attendu est connu
    difference = computed(() => {
        const expected = this.target().expected;
        const typed = this.typed();

        if (!this.edited() || expected === null || typed === null) return null;
        if (this.form.controls.actualAmount.invalid) return null;

        return Number(typed) - expected;
    });

    needsReason = computed(() => this.difference() !== null && this.difference() !== 0);

    // Raison choisie d'un tap
    pickReason(reason: string, control: FormControl<string>) {
        control.setValue(reason);
        this.reasonMissing.set(false);
    }

    open(target: CountTarget) {
        this.target.set(target);
        this.result.set(null);
        this.mobileMoneyRequest++;
        this.mobileMoneyTotal.set(null);
        this.showMobileMoney.set(false);
        this.mobileMoneyError.set(false);
        this.reset();
        this.form.reset();

        // Rectifier : on part du montant déjà compté, l'écart se voit tout de suite
        if (target.previous !== undefined && target.previous !== null) {
            this.form.controls.actualAmount.setValue(target.previous);
            this.edited.set(true);
        }
        this.dialog().nativeElement.showModal();
    }

    toggleMobileMoney(visible: boolean) {
        this.showMobileMoney.set(visible);
        if (visible) this.loadMobileMoney();
    }

    retryMobileMoney() {
        this.loadMobileMoney();
    }

    private loadMobileMoney() {
        const sessionId = this.target().sessionId;
        if (sessionId === undefined || this.mobileMoneyTotal() !== null) return;

        const request = ++this.mobileMoneyRequest;
        this.mobileMoneyError.set(false);
        this.cash.getSession(sessionId).subscribe({
            next: (session) => {
                if (request === this.mobileMoneyRequest) {
                    this.mobileMoneyTotal.set(session.mobile_money_total ?? 0);
                }
            },
            error: () => {
                if (request === this.mobileMoneyRequest) this.mobileMoneyError.set(true);
            },
        });
    }

    // Caisse déjà comptée avec un écart sans raison : la fenêtre s'ouvre sur la question
    openReason(session: CashSession) {
        this.target.set({ expected: session.theoretical_amount, sessionId: session.id });
        this.result.set(session);
        this.mobileMoneyRequest++;
        this.mobileMoneyTotal.set(session.mobile_money_total ?? null);
        this.showMobileMoney.set(false);
        this.mobileMoneyError.set(false);
        this.reset();
        this.dialog().nativeElement.showModal();
    }

    private reset() {
        this.saving.set(false);
        this.error.set(null);
        this.edited.set(false);
        this.reasonMissing.set(false);
        this.reasonSaved.set(false);
        this.reasonControl.reset();
    }

    close() {
        // Pendant l'envoi, la réponse doit arriver sur cette fenêtre ouverte
        if (this.saving()) return;
        this.dialog().nativeElement.close();
    }

    // Échap ferme un <dialog> sans passer par close()
    onCancel(event: Event) {
        if (this.saving()) event.preventDefault();
    }

    // Ne rien renvoyer ici : Angular annule le clic si le gestionnaire renvoie false
    onBackdropClick(event: MouseEvent) {
        if (event.target === this.dialog().nativeElement) {
            this.close();
        }
    }

    submit() {
        if (this.outbox.count() > 0) return;

        const { actualAmount, closingNote } = this.form.getRawValue();

        if (this.form.invalid || actualAmount === null) {
            this.form.markAllAsTouched();
            return;
        }

        // Montant exact : une raison tapée avant de corriger le montant ne doit pas partir
        const note = this.needsReason() ? closingNote : "";

        // Écart connu : pas de comptage sans sa raison (à l'aveugle, elle est demandée juste après)
        if (this.needsReason() && !note.trim()) {
            this.reasonMissing.set(true);
            return;
        }

        this.saving.set(true);
        this.error.set(null);

        // Le fond pour demain vient des réglages : le serveur l'applique lui-même
        this.cash.count(actualAmount, note, this.target().sessionId).subscribe({
            next: (session) => {
                this.saving.set(false);
                this.result.set(session);
                if (session.mobile_money_total !== undefined) {
                    this.mobileMoneyTotal.set(session.mobile_money_total);
                }
                this.counted.emit();
            },
            error: (err: HttpErrorResponse) => {
                this.saving.set(false);

                // Attendu périmé à l'écran : le serveur voit un écart, on montre le champ de la raison
                if (err.error?.code === "REASON_REQUIRED" && Number.isFinite(err.error.difference)) {
                    this.target.update((target) => ({
                        ...target,
                        expected: actualAmount - err.error.difference,
                    }));
                    this.reasonMissing.set(true);
                    return;
                }

                this.error.set(err.error?.message ?? "Impossible d'enregistrer le comptage.");
            },
        });
    }

    saveReason() {
        const session = this.result();
        const note = this.reasonControl.value.trim();

        if (!session || this.saving()) return;
        if (!note) {
            this.reasonMissing.set(true);
            return;
        }

        this.saving.set(true);
        this.error.set(null);

        this.cash.addReason(session.id, note).subscribe({
            next: (updated) => {
                this.saving.set(false);
                this.result.set({ ...session, closing_note: updated.closing_note });
                this.reasonSaved.set(true);
                this.counted.emit();
            },
            error: (err: HttpErrorResponse) => {
                this.saving.set(false);
                this.error.set(err.error?.message ?? "Impossible d'enregistrer la raison.");
            },
        });
    }
}
