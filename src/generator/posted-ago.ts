/** The calendar day in Paris of an instant, `YYYY-MM-DD`. */
const parisDay = (date: Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(date);

/**
 * The publication date an Annonce tells relative to now, as LinkedIn shows it
 * (« 3 days ago », « Reposted 2 weeks ago », « il y a 5 heures »…), as a day in Paris
 * (`YYYY-MM-DD`). The first such phrase of the text wins; none: none.
 */
export function postedAgo(text: string, now = new Date()): string | undefined {
  const english =
    /\b(an?|one|\d{1,3})\s+(minute|hour|day|week|month)s?\s+ago\b/i.exec(text);
  const french =
    /\bil\s+y\s+a\s+(une?|\d{1,3})\s+(minute|heure|jour|semaine|mois)s?\b/i.exec(
      text,
    );
  // Both may be there (a French page quoting an English one): the earlier wins.
  const found = [english, french]
    .filter((match) => match !== null)
    .toSorted((a, b) => a.index - b.index)[0];
  if (!found) return undefined;
  const [, amount = "", unit = ""] = found;
  const count = /^\d+$/.test(amount) ? Number(amount) : 1;
  switch (unit.toLowerCase()) {
    // Minutes and hours: back from now, then its day in Paris (20 hours ago at 9 is yesterday).
    case "minute":
      return parisDay(new Date(now.getTime() - count * 60_000));
    case "hour":
    case "heure":
      return parisDay(new Date(now.getTime() - count * 3_600_000));
  }
  const date = new Date(`${parisDay(now)}T12:00:00Z`);
  switch (unit.toLowerCase()) {
    case "week":
    case "semaine":
      date.setUTCDate(date.getUTCDate() - 7 * count);
      break;
    case "month":
    case "mois":
      date.setUTCMonth(date.getUTCMonth() - count);
      break;
    default:
      date.setUTCDate(date.getUTCDate() - count);
  }
  return date.toISOString().slice(0, 10);
}
