import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, inject, output, signal, viewChild } from "@angular/core";
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";

import { copyText } from "../../../../shared/copy-text";
import { Icon } from "../../../../shared/icon/icon";
import { PhoneField } from "../../../../shared/phone-field/phone-field";
import { CreatedReferrer } from "../referral.model";
import { ReferralAdminService } from "../referral-admin.service";

// Nouveau démarcheur : il reçoit un e-mail pour choisir son mot de passe, son code est créé tout de suite
@Component({
    selector: "app-new-referrer-dialog",
    imports: [ReactiveFormsModule, Icon, PhoneField],
    templateUrl: "./new-referrer-dialog.html",
    styleUrls: ["../../../../shared/dialog/dialog.css", "./new-referrer-dialog.css"],
})
export class NewReferrerDialog {
    private referral = inject(ReferralAdminService);
    private fb = inject(NonNullableFormBuilder);
    private dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");

    created = output<CreatedReferrer>();

    form = this.fb.group({
        firstName: ["", [Validators.required, Validators.maxLength(50)]],
        lastName: ["", [Validators.required, Validators.maxLength(50)]],
        email: ["", [Validators.required, Validators.email, Validators.maxLength(160)]],
        phone: ["", [Validators.required, Validators.maxLength(40)]],
        commissionRate: [25, [Validators.required, Validators.min(0), Validators.max(100)]],
    });

    saving = signal(false);
    error = signal<string | null>(null);
    done = signal<CreatedReferrer | null>(null);
    copied = signal(false);

    open() {
        this.form.reset();
        this.error.set(null);
        this.done.set(null);
        this.copied.set(false);
        this.dialog().nativeElement.showModal();
    }

    close() {
        if (this.saving()) return;
        this.dialog().nativeElement.close();
    }

    onCancel(event: Event) {
        if (this.saving()) event.preventDefault();
    }

    invalid(name: keyof typeof this.form.controls) {
        const control = this.form.controls[name];
        return control.invalid && (control.touched || control.dirty);
    }

    submit() {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        const value = this.form.getRawValue();
        this.saving.set(true);
        this.error.set(null);

        this.referral
            .createReferrer({
                firstName: value.firstName.trim(),
                lastName: value.lastName.trim(),
                email: value.email.trim().toLowerCase(),
                phone: value.phone,
                commissionRate: Number(value.commissionRate),
            })
            .subscribe({
                next: (result) => {
                    this.saving.set(false);
                    this.done.set(result);
                    this.created.emit(result);
                },
                error: (err: HttpErrorResponse) => {
                    this.saving.set(false);
                    this.error.set(err.error?.message ?? "Impossible de créer le démarcheur.");
                },
            });
    }

    async copyLink() {
        const done = this.done();
        if (done) this.copied.set(await copyText(done.link));
    }
}
