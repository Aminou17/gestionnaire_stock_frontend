import { Component, input, model, output } from "@angular/core";
import { FormsModule } from "@angular/forms";

import { Icon } from "../../../../shared/icon/icon";

// Champ de réponse rapide en bas d'une conversation.
// Entrée saute une ligne ; Ctrl+Entrée (Cmd+Entrée sur Mac) envoie.
@Component({
    selector: "app-reply-box",
    imports: [FormsModule, Icon],
    templateUrl: "./reply-box.html",
    styleUrl: "./reply-box.css",
})
export class ReplyBox {
    text = model("");
    placeholder = input("Écrire une réponse");
    max = input(2000);
    sending = input(false);

    send = output<string>();

    protected submit() {
        const text = this.text().trim();
        if (!text || this.sending()) return;

        this.send.emit(text);
    }

    protected onKeydown(event: KeyboardEvent) {
        if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;

        event.preventDefault();
        this.submit();
    }
}
