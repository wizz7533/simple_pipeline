// Dates au format AAAA-MM-JJ, sans heure : elles se comparent comme du texte.
const parisDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** La date de Paris, même si le serveur est en UTC. */
export function todayInParis(now: Date = new Date()): string {
  const parts = Object.fromEntries(
    parisDate.formatToParts(now).map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // JavaScript transforme le 30 février en 2 mars : on compare avec l'original.
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
  );
}

/** `due` : à relancer aujourd'hui, retards compris. */
export function describeFollowUp(date: string, today: string = todayInParis()) {
  const [year, month, day] = date.split("-");
  return {
    label: date === today ? "Aujourd'hui" : `${day}/${month}/${year}`,
    due: date <= today,
  };
}

/** Calculs en UTC : un jour y dure toujours 24 heures. */
export function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

/** Le même jour du mois suivant, ou son dernier jour : 31 janvier, 28 février. */
export function addMonth(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  // Le jour 0 d'un mois est le dernier du mois d'avant.
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

export type QuickDate = { label: string; date: string };

export function quickDates(today: string): QuickDate[] {
  return [
    { label: "Demain", date: addDays(today, 1) },
    { label: "Dans 3 jours", date: addDays(today, 3) },
    { label: "Dans 1 semaine", date: addDays(today, 7) },
    { label: "Dans 1 mois", date: addMonth(today) },
  ];
}
