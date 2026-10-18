const monthFormat = new Intl.DateTimeFormat("fr-FR", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatMonth(month: string): string {
  return monthFormat.format(new Date(`${month}-01T00:00:00Z`));
}

/** « mars 2025 – aujourd'hui », « févr. 2023 – févr. 2025 », « août 2015 ». */
export function formatPeriod(period: { start: string; end: string | null }) {
  if (period.end === period.start) return formatMonth(period.start);
  const end = period.end ? formatMonth(period.end) : "aujourd'hui";
  return `${formatMonth(period.start)} – ${end}`;
}
