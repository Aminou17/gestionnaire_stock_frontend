// Nouvelle date de fin d'abonnement : à partir de la dernière date payée si elle est à venir, sinon d'aujourd'hui.
// Même jour le mois voulu, ramené au dernier jour du mois si besoin (31 janvier + 1 mois donne 28 février).
export function extendedDate(current: string | null, months: number, today = new Date()) {
    const todayText = today.toISOString().slice(0, 10);
    const base = current && current >= todayText ? current : todayText;

    const [year, month, day] = base.split("-").map(Number);
    const target = new Date(Date.UTC(year, month - 1 + months, 1));
    const lastDay = new Date(
        Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
    ).getUTCDate();
    target.setUTCDate(Math.min(day, lastDay));

    return target.toISOString().slice(0, 10);
}
