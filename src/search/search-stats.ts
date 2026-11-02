import type { AnnonceStatus } from "../corpus/annonce-store.ts";
import type { StatsEvent } from "../corpus/candidature-stats.ts";

/** What a Recherche brought, from the offers it met to the interviews. */
export type SearchStats = {
  seen: number;
  annonces: number;
  retained: number;
  sent: number;
  interviews: number;
};

/**
 * The statistics of a Recherche: the offers it met, the Annonces it found (one found
 * by two Recherches counts for each), those retained, their Candidatures sent and
 * those that reached an interview (or an offer), at any date.
 */
export function searchStats(
  searchId: number,
  {
    seenCounts,
    foundBy,
    annonceStatuses,
    candidatureOf,
    events,
  }: {
    seenCounts: ReadonlyMap<number, number>;
    foundBy: readonly { annonceId: number; searchId: number }[];
    annonceStatuses: ReadonlyMap<number, AnnonceStatus>;
    /** The Candidature answering each Annonce. */
    candidatureOf: ReadonlyMap<number, number>;
    events: readonly StatsEvent[];
  },
): SearchStats {
  const annonces = foundBy
    .filter((link) => link.searchId === searchId)
    .map((link) => link.annonceId);
  const candidatures = new Set(
    annonces.flatMap((id) => {
      const candidature = candidatureOf.get(id);
      return candidature === undefined ? [] : [candidature];
    }),
  );
  const reaching = (...statuses: string[]) =>
    new Set(
      events
        .filter(
          (event) =>
            candidatures.has(event.candidatureId) &&
            event.type === "status" &&
            statuses.includes(event.to ?? ""),
        )
        .map((event) => event.candidatureId),
    ).size;
  return {
    seen: seenCounts.get(searchId) ?? 0,
    annonces: annonces.length,
    retained: annonces.filter((id) => annonceStatuses.get(id) === "retenue")
      .length,
    sent: reaching("envoyee"),
    interviews: reaching("entretien", "offre"),
  };
}
