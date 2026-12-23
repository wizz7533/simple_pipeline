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
