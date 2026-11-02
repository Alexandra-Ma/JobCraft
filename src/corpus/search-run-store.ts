import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { corpusStore } from "./store.ts";

/** What became of an Offre vue: imported as an Annonce, or why not. */
export const seenOutcomes = [
  "imported",
  "closed",
  "excluded-word",
  "excluded-company",
  "detail-failed",
] as const;

export type SeenOutcome = (typeof seenOutcomes)[number];

/** An Offre vue, by its Plateforme and its identifier there. */
export type SeenOffer = {
  plateformeId: number;
  externalId: string;
  url: string;
  outcome: SeenOutcome;
  annonceId?: number;
};

/** A run of a Recherche on a Plateforme. */
export type SearchRun = {
  id: number;
  startedAt: string;
  finishedAt: string;
  searchId: number;
  plateformeId: number;
  seen: number;
  created: number;
  rejected: number;
  error?: string;
};

const seenRow = z.object({
  url: z.string(),
  outcome: z.enum(seenOutcomes),
  annonce_id: z.number().nullable(),
});

const runRow = z.object({
  id: z.number(),
  started_at: z.string(),
  finished_at: z.string(),
  search_id: z.number(),
  plateforme_id: z.number(),
  seen: z.number(),
  created: z.number(),
  rejected: z.number(),
  error: z.string().nullable(),
});

/** The calendar day in Paris of an instant, `YYYY-MM-DD`. */
export const parisDay = (instant: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(
    new Date(instant),
  );

/** How long the runs are kept: the Offres vues, never forgotten, keep the counts. */
const keptDays = 90;

/** The Offres vues and the runs of the Recherches, in the database of the Corpus. */
export function openSearchRunStore(db: DatabaseSync) {
  function runs(): SearchRun[] {
    return z
      .array(runRow)
      .parse(db.prepare("SELECT * FROM search_runs ORDER BY id").all())
      .map((row) => ({
        id: row.id,
        startedAt: row.started_at,
        finishedAt: row.finished_at,
        searchId: row.search_id,
        plateformeId: row.plateforme_id,
        seen: row.seen,
        created: row.created,
        rejected: row.rejected,
        ...(row.error === null ? {} : { error: row.error }),
      }));
  }

  return {
    seen(plateformeId: number, externalId: string): SeenOffer | undefined {
      const row = db
        .prepare(
          "SELECT url, outcome, annonce_id FROM seen_offers WHERE plateforme_id = ? AND external_id = ?",
        )
        .get(plateformeId, externalId);
      if (!row) return undefined;
      const seen = seenRow.parse(row);
      return {
        plateformeId,
        externalId,
        url: seen.url,
        outcome: seen.outcome,
        ...(seen.annonce_id === null ? {} : { annonceId: seen.annonce_id }),
      };
    },

    /** Records what became of an offer; a second time (a detail that failed), replaces it. */
    record(offer: SeenOffer, at: string) {
      db.prepare(
        `INSERT INTO seen_offers (plateforme_id, external_id, url, first_seen_at, outcome, annonce_id)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (plateforme_id, external_id) DO UPDATE SET outcome = excluded.outcome, annonce_id = excluded.annonce_id`,
      ).run(
        offer.plateformeId,
        offer.externalId,
        offer.url,
        at,
        offer.outcome,
        offer.annonceId ?? null,
      );
    },

    /** Records a run; not for a Recherche deleted in the meantime. */
    addRun(run: Omit<SearchRun, "id">) {
      db.prepare(
        "INSERT INTO search_runs (started_at, finished_at, search_id, plateforme_id, seen, created, rejected, error) SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM searches WHERE id = ?)",
      ).run(
        run.startedAt,
        run.finishedAt,
        run.searchId,
        run.plateformeId,
        run.seen,
        run.created,
        run.rejected,
        run.error ?? null,
        run.searchId,
      );
    },

    runs,

    /**
     * The runs of the last daily search: those of the day (in Paris) of the latest run;
     * none before the first.
     */
    lastRuns(): SearchRun[] {
      const all = runs();
      const latest = all.at(-1);
      if (!latest) return [];
      const day = parisDay(latest.startedAt);
      return all.filter((run) => parisDay(run.startedAt) === day);
    },

    /** Forgets the runs older than 90 days before `now`. */
    purge(now: Date) {
      const limit = new Date(now.getTime() - keptDays * 86_400_000);
      db.prepare("DELETE FROM search_runs WHERE started_at < ?").run(
        limit.toISOString(),
      );
    },
  };
}

export type SearchRunStore = ReturnType<typeof openSearchRunStore>;

/** The Offres vues and runs of the site's database (the same connection as the Corpus). */
export function searchRunStore(): SearchRunStore {
  return openSearchRunStore(corpusStore().connection());
}
