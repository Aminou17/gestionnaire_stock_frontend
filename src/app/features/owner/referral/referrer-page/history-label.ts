import { ReferrerHistoryEvent } from "../referral.model";

const money = (value: unknown) => `${Number(value ?? 0).toLocaleString("fr-FR")} F`;

// Ce que le propriétaire a fait sur ce partenaire, en une phrase
export const historyLabel = (event: ReferrerHistoryEvent): string => {
    const d = event.details ?? {};
    const reason = typeof d["reason"] === "string" && d["reason"] ? ` · ${d["reason"]}` : "";

    switch (event.action) {
        case "REFERRER_CREATED":
            return `Compte créé par vous, taux ${d["rate"] ?? ""} %`;
        case "REFERRER_SIGNED_UP":
            return "Inscrit lui-même sur le site";
        case "REFERRER_INVITE_SENT":
            return "Lien de mot de passe envoyé";
        case "REFERRER_RATE_CHANGED":
            return d["from"] !== undefined && d["from"] !== null
                ? `Taux passé de ${d["from"]} % à ${d["rate"]} %`
                : `Taux changé à ${d["rate"]} %`;
        case "REFERRER_SUSPENDED": {
            const cancelled = Number(d["cancelledAmount"] ?? 0);
            return (
                "Suspendu" +
                (cancelled > 0 ? `, ${money(cancelled)} de gains annulés` : "") +
                reason
            );
        }
        case "REFERRER_REACTIVATED":
            return "Réactivé";
        default:
            return "Action sur le compte";
    }
};
