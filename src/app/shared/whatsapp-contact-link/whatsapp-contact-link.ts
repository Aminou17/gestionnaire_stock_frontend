import { HttpClient } from "@angular/common/http";
import { Component, inject, signal } from "@angular/core";

import { API_URL } from "../../core/api.config";
import { WhatsappIcon } from "../icon/whatsapp-icon";

@Component({
    selector: "app-whatsapp-contact-link",
    imports: [WhatsappIcon],
    template: `
        <a class="whatsapp-contact-link" [href]="url()" target="_blank" rel="noopener noreferrer"
           aria-label="Nous écrire sur WhatsApp" title="Nous écrire sur WhatsApp">
            <app-whatsapp-icon [size]="16" />
        </a>
    `,
    styles: `
        :host { display:inline-flex; align-items:center; vertical-align:middle; }
        .whatsapp-contact-link { display:inline-flex; align-items:center; justify-content:center; width:24px; height:24px; color:#16a34a; vertical-align:middle; }
        .whatsapp-contact-link:hover { color:#15803d; }
    `,
})
export class WhatsappContactLink {
    private http = inject(HttpClient);
    protected url = signal("https://wa.me/?text=Bonjour%2C%20je%20souhaite%20contacter%20Caissoro");

    constructor() {
        this.http.get<{ whatsapp: string | null }>(`${API_URL}/auth/public-whatsapp`).subscribe({
            next: ({ whatsapp }) => {
                if (whatsapp) this.url.set(`https://wa.me/${whatsapp}?text=Bonjour%2C%20je%20souhaite%20en%20savoir%20plus%20sur%20Caissoro`);
            },
        });
    }
}
