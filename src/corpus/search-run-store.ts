import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { parisDay as parisDayOf, parisHour } from "../lib/paris-time.ts";
import { type Reading, readingSchema } from "../search/reading.ts";
import { parisDay } from "./search-launch-days.ts";
import { corpusStore } from "./store.ts";

export { parisDay };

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

/** Who started a Recherche: Alexandra from the Backoffice, or the script. */
export const launchTriggers = ["manual", "job"] as const;

export type LaunchTrigger = (typeof launchTriggers)[number];

/**
 * What a Recherche is at: running; interrupted (still unfinished after 30 min: the
 * site restarted); failed (a Plateforme refused or failed); done.
 */
export type LaunchState = "running" | "interrupted" | "failed" | "done";

/** A Recherche in the Journal des recherches, with what its runs did. */
export type JournalEntry = {
  id: number;
  startedAt: string;
  trigger: LaunchTrigger;
  state: LaunchState;
  /** The Plateformes queried, by name, in alphabetical order. */
  plateformes: string[];
  created: number;
  /** What each Plateforme in error said. */
  errors: { plateforme: string; error: string }[];
};

/** Taking a Recherche: started, or refused because one is running since `since`. */
export type LaunchStart =
  | { started: true; launchId: number }
  | { started: false; since: string };

/** A run of a Recherche (a pass, ADR 0011) for a Profil de recherche on a Plateforme. */
export type SearchRun = {
  id: number;
  launchId: number;
  startedAt: string;
  finishedAt: string;
  searchId: number;
  plateformeId: number;
  seen: number;
  created: number;
  rejected: number;
  error?: string;
  /** What the readings of its offers cost (ADR 0013), when it read some. */
  cost?: RunCost;
};

/** The model that read the offers of a run, and the tokens of all its readings. */
export type RunCost = {
  model: string;
  inputTokens: number;
  outputTokens: number;
};

const seenRow = z.object({
  url: z.string(),
  outcome: z.enum(seenOutcomes),
  annonce_id: z.number().nullable(),
});

const runRow = z.object({
  id: z.number(),
  launch_id: z.number(),
  started_at: z.string(),
  finished_at: z.string(),
  search_id: z.number(),
  plateforme_id: z.number(),
  seen: z.number(),
  created: z.number(),
  rejected: z.number(),
  error: z.string().nullable(),
  model: z.string().nullable(),
  input_tokens: z.number(),
  output_tokens: z.number(),
});

const launchRow = z.object({
  id: z.number(),
  started_at: z.string(),
  finished_at: z.string().nullable(),
  trigger: z.enum(launchTriggers),
});

const journalRunRow = z.object({
  launch_id: z.number(),
  plateforme: z.string(),
  created: z.number(),
  error: z.string().nullable(),
});

/** How long the runs are kept: the Offres vues, never forgotten, keep the counts. */
const keptDays = 90;

/** After this long unfinished, a Recherche was interrupted: it no longer holds the lock. */
export const interruptedAfterMs = 30 * 60_000;

/** The Offres vues and the runs of the Recherches, in the database of the Corpus. */
export function openSearchRunStore(db: DatabaseSync) {
  function runs(): SearchRun[] {
    return z
      .array(runRow)
      .parse(db.prepare("SELECT * FROM search_runs ORDER BY id").all())
      .map((row) => ({
        id: row.id,
        launchId: row.launch_id,
        startedAt: row.started_at,
        finishedAt: row.finished_at,
        searchId: row.search_id,
        plateformeId: row.plateforme_id,
        seen: row.seen,
        created: row.created,
        rejected: row.rejected,
        ...(row.error === null ? {} : { error: row.error }),
        ...(row.model === null
          ? {}
          : {
              cost: {
                model: row.model,
                inputTokens: row.input_tokens,
                outputTokens: row.output_tokens,
              },
            }),
      }));
  }

  function runningSince(now: Date): string | undefined {
    const row = db
      .prepare(
        "SELECT started_at FROM search_launches WHERE finished_at IS NULL AND started_at > ? ORDER BY started_at DESC LIMIT 1",
      )
      .get(new Date(now.getTime() - interruptedAfterMs).toISOString());
    return row
      ? z.object({ started_at: z.string() }).parse(row).started_at
      : undefined;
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

    /** What an offer says of its ways of working and contracts, once read (ADR 0013). */
    reading(plateformeId: number, externalId: string): Reading | undefined {
      const row = db
        .prepare(
          "SELECT work_modes, contracts FROM offer_readings WHERE plateforme_id = ? AND external_id = ?",
        )
        .get(plateformeId, externalId);
      if (!row) return undefined;
      const read = z
        .object({ work_modes: z.string(), contracts: z.string() })
        .parse(row);
      return readingSchema.parse({
        workModes: JSON.parse(read.work_modes),
        contracts: JSON.parse(read.contracts),
      });
    },

    /** Keeps what an offer says, so that it is never read again. */
    saveReading(
      plateformeId: number,
      externalId: string,
      reading: Reading,
      at: string,
    ) {
      db.prepare(
        `INSERT INTO offer_readings (plateforme_id, external_id, work_modes, contracts, read_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (plateforme_id, external_id) DO UPDATE SET work_modes = excluded.work_modes, contracts = excluded.contracts, read_at = excluded.read_at`,
      ).run(
        plateformeId,
        externalId,
        JSON.stringify(reading.workModes),
        JSON.stringify(reading.contracts),
        at,
      );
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
        "INSERT INTO search_runs (launch_id, started_at, finished_at, search_id, plateforme_id, seen, created, rejected, error, model, input_tokens, output_tokens) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM searches WHERE id = ?)",
      ).run(
        run.launchId,
        run.startedAt,
        run.finishedAt,
        run.searchId,
        run.plateformeId,
        run.seen,
        run.created,
        run.rejected,
        run.error ?? null,
        run.cost?.model ?? null,
        run.cost?.inputTokens ?? 0,
        run.cost?.outputTokens ?? 0,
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

    /**
     * Takes the lock: records a Recherche started at `now`, unless another one is
     * running (unfinished, and started less than 30 min ago). One write transaction:
     * the site and the script share the database, and never both get it.
     */
    startLaunch(trigger: LaunchTrigger, now: Date): LaunchStart {
      db.exec("BEGIN IMMEDIATE");
      try {
        const running = runningSince(now);
        if (running) {
          db.exec("COMMIT");
          return { started: false, since: running };
        }
        const { lastInsertRowid } = db
          .prepare(
            "INSERT INTO search_launches (started_at, trigger) VALUES (?, ?)",
          )
          .run(now.toISOString(), trigger);
        db.exec("COMMIT");
        return { started: true, launchId: Number(lastInsertRowid) };
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },

    /** Ends a Recherche, which frees the lock. */
    finishLaunch(launchId: number, now: Date) {
      db.prepare("UPDATE search_launches SET finished_at = ? WHERE id = ?").run(
        now.toISOString(),
        launchId,
      );
    },

    /** When the running Recherche started, if one is running. */
    runningSince,

    /**
     * Whether a Recherche started today in Paris, at `fromHour` or later, has finished:
     * manual or job, failed too (ADR 0012). An interrupted one does not count.
     */
    finishedToday(now: Date, fromHour: number): boolean {
      const rows = z
        .array(z.object({ started_at: z.string() }))
        .parse(
          db
            .prepare(
              "SELECT started_at FROM search_launches WHERE finished_at IS NOT NULL AND started_at >= ?",
            )
            .all(new Date(now.getTime() - 86_400_000).toISOString()),
        );
      const today = parisDayOf(now);
      return rows.some(({ started_at }) => {
        const started = new Date(started_at);
        return parisDayOf(started) === today && parisHour(started) >= fromHour;
      });
    },

    /** The Recherches of the last 90 days, the latest first, with what they did. */
    journal(now: Date): JournalEntry[] {
      const launches = z
        .array(launchRow)
        .parse(
          db
            .prepare(
              "SELECT * FROM search_launches WHERE started_at >= ? ORDER BY started_at DESC, id DESC",
            )
            .all(keptSince(now)),
        );
      const runs = z.array(journalRunRow).parse(
        db
          .prepare(
            `SELECT search_runs.launch_id, plateformes.name AS plateforme, search_runs.created, search_runs.error
             FROM search_runs JOIN plateformes ON plateformes.id = search_runs.plateforme_id
             ORDER BY search_runs.id`,
          )
          .all(),
      );
      return launches.map((launch) => {
        const own = runs.filter((run) => run.launch_id === launch.id);
        const errors = [
          ...new Map(
            own.flatMap((run) =>
              run.error === null
                ? []
                : [
                    [
                      `${run.plateforme}\u0000${run.error}`,
                      { plateforme: run.plateforme, error: run.error },
                    ] as const,
                  ],
            ),
          ).values(),
        ];
        return {
          id: launch.id,
          startedAt: launch.started_at,
          trigger: launch.trigger,
          state: stateOf(launch.started_at, launch.finished_at, errors, now),
          plateformes: [...new Set(own.map((run) => run.plateforme))].toSorted(
            (a, b) => a.localeCompare(b, "fr"),
          ),
          created: own.reduce((total, run) => total + run.created, 0),
          errors,
        };
      });
    },

    /** Forgets the runs, then the Recherches, older than 90 days before `now`. */
    purge(now: Date) {
      const limit = keptSince(now);
      db.prepare("DELETE FROM search_runs WHERE started_at < ?").run(limit);
      db.prepare(
        "DELETE FROM search_launches WHERE started_at < ? AND id NOT IN (SELECT launch_id FROM search_runs)",
      ).run(limit);
    },
  };
}

export type SearchRunStore = ReturnType<typeof openSearchRunStore>;

/** The Offres vues and runs of the site's database (the same connection as the Corpus). */
export function searchRunStore(): SearchRunStore {
  return openSearchRunStore(corpusStore().connection());
}

const keptSince = (now: Date) =>
  new Date(now.getTime() - keptDays * 86_400_000).toISOString();

/** What a Recherche is at, from its dates and its errors (ADR 0011). */
function stateOf(
  startedAt: string,
  finishedAt: string | null,
  errors: readonly unknown[],
  now: Date,
): LaunchState {
  if (finishedAt === null) {
    return now.getTime() - new Date(startedAt).getTime() < interruptedAfterMs
      ? "running"
      : "interrupted";
  }
  return errors.length > 0 ? "failed" : "done";
}
