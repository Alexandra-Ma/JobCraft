import type { CandidatureType } from "./candidature-store.ts";

/** The periods the statistics cover: the current week (from Monday), month, quarter, or all. */
export const statsPeriods = ["semaine", "mois", "trimestre", "tout"] as const;

export type StatsPeriod = (typeof statsPeriods)[number];

export const statsPeriodLabels: Record<StatsPeriod, string> = {
  semaine: "Cette semaine",
  mois: "Ce mois-ci",
  trimestre: "Ce trimestre",
  tout: "Tout",
};

/** A line of a Candidature's Journal, as the statistics read it. */
export type StatsEvent = {
  candidatureId: number;
  candidatureType: CandidatureType;
  type: string;
  /** The status reached, for a change of status. */
  to?: string;
  /** The declared date, `YYYY-MM-DD`. */
  declaredAt: string;
};

/** What Alexandra did in a period (ticket 10). */
export type Stats = {
  sent: number;
  relances: number;
  interviews: number;
  refusals: number;
  offers: number;
  /**
   * Among the Candidatures sent in the period, the share that reached an interview
   * (or an offer), from 0 to 1; `undefined` when none was sent.
   */
  interviewRate?: number;
};

const day = (date: string) => new Date(`${date}T12:00:00Z`);
const iso = (date: Date) => date.toISOString().slice(0, 10);

/**
 * The first day of the period that holds `today` (`YYYY-MM-DD`, in Paris); `undefined`
 * for all time. The week starts on Monday.
 */
export function periodStart(
  period: StatsPeriod,
  today: string,
): string | undefined {
  const date = day(today);
  switch (period) {
    case "semaine":
      date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
      return iso(date);
    case "mois":
      return `${today.slice(0, 7)}-01`;
    case "trimestre": {
      const month = Math.floor(date.getUTCMonth() / 3) * 3 + 1;
      return `${today.slice(0, 4)}-${String(month).padStart(2, "0")}-01`;
    }
    case "tout":
      return undefined;
  }
}

/**
 * The statistics of a period, from the dated events of the Journal: each Candidature
 * counts once per status reached, each Relance on its own. The Transmissions are not
 * Candidatures: they are left out.
 */
export function statsFor(
  events: readonly StatsEvent[],
  period: StatsPeriod,
  today: string,
): Stats {
  const start = periodStart(period, today);
  const counted = events.filter(
    (event) => event.candidatureType !== "transmission",
  );
  const within = counted.filter(
    (event) =>
      (start === undefined || event.declaredAt >= start) &&
      event.declaredAt <= today,
  );
  const reaching = (status: string) =>
    new Set(
      within
        .filter((event) => event.type === "status" && event.to === status)
        .map((event) => event.candidatureId),
    );
  const sent = reaching("envoyee");
  // An interview reached at any time: the answer may come after the period.
  const interviewed = new Set(
    counted
      .filter(
        (event) =>
          event.type === "status" &&
          (event.to === "entretien" || event.to === "offre"),
      )
      .map((event) => event.candidatureId),
  );
  const sentInterviewed = [...sent].filter((id) => interviewed.has(id)).length;
  return {
    sent: sent.size,
    relances: within.filter((event) => event.type === "relance").length,
    interviews: reaching("entretien").size,
    refusals: reaching("refusee").size,
    offers: reaching("offre").size,
    ...(sent.size > 0 ? { interviewRate: sentInterviewed / sent.size } : {}),
  };
}

/** The statistics of every period, computed once: the band switches between them. */
export function statsByPeriod(
  events: readonly StatsEvent[],
  today: string,
): Record<StatsPeriod, Stats> {
  return {
    semaine: statsFor(events, "semaine", today),
    mois: statsFor(events, "mois", today),
    trimestre: statsFor(events, "trimestre", today),
    tout: statsFor(events, "tout", today),
  };
}

const percent = new Intl.NumberFormat("fr-FR", {
  style: "percent",
  maximumFractionDigits: 0,
});

/** The figures shown, in order, with their labels. */
export const statsTiles: { label: string; value: (stats: Stats) => string }[] =
  [
    { label: "Envoyées", value: (stats) => String(stats.sent) },
    { label: "Relances", value: (stats) => String(stats.relances) },
    { label: "Entretiens", value: (stats) => String(stats.interviews) },
    { label: "Refus", value: (stats) => String(stats.refusals) },
    { label: "Offres", value: (stats) => String(stats.offers) },
    {
      label: "Taux d'entretien",
      value: (stats) =>
        stats.interviewRate === undefined
          ? "–"
          : percent.format(stats.interviewRate),
    },
  ];
