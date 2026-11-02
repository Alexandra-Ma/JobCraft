import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { type Criteria, criteriaSchema } from "../search/criteria.ts";
import { corpusStore } from "./store.ts";

/** A Recherche as saved: its criteria, its Plateformes and the Annonces it found. */
export type SearchRow = {
  id: number;
  name: string;
  criteria: Criteria;
  plateformes: { id: number; name: string }[];
  paused: boolean;
  /** Set once deleted while Annonces came from it: kept for the statistics. */
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
  annonceCount: number;
};

/** What Alexandra sets of a Recherche. */
export type SearchInput = {
  name: string;
  criteria: Criteria;
  plateformeIds: number[];
  paused: boolean;
};

const rowSchema = z.object({
  id: z.number(),
  name: z.string(),
  criteria: z.string(),
  paused: z.number(),
  archived_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  annonce_count: z.number(),
});

const plateformeRows = z.array(
  z.object({ search_id: z.number(), id: z.number(), name: z.string() }),
);

const select = `
  SELECT searches.*,
    (SELECT COUNT(*) FROM annonce_searches WHERE annonce_searches.search_id = searches.id) AS annonce_count
  FROM searches`;

/** The Recherches, in the database of the Corpus. */
export function openSearchStore(db: DatabaseSync) {
  const now = () => new Date().toISOString();

  function rowsOf(where: string, ...params: number[]): SearchRow[] {
    const rows = z
      .array(rowSchema)
      .parse(
        db
          .prepare(`${select} ${where} ORDER BY searches.name COLLATE NOCASE`)
          .all(...params),
      );
    const plateformes = plateformeRows.parse(
      db
        .prepare(
          "SELECT search_id, plateformes.id, plateformes.name FROM search_plateformes JOIN plateformes ON plateformes.id = search_plateformes.plateforme_id ORDER BY plateformes.name",
        )
        .all(),
    );
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      criteria: criteriaSchema.parse(JSON.parse(row.criteria)),
      plateformes: plateformes
        .filter((plateforme) => plateforme.search_id === row.id)
        .map(({ id, name }) => ({ id, name })),
      paused: row.paused === 1,
      ...(row.archived_at === null ? {} : { archivedAt: row.archived_at }),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      annonceCount: row.annonce_count,
    }));
  }

  function setPlateformes(id: number, plateformeIds: number[]) {
    db.prepare("DELETE FROM search_plateformes WHERE search_id = ?").run(id);
    for (const plateformeId of new Set(plateformeIds)) {
      db.prepare(
        "INSERT INTO search_plateformes (search_id, plateforme_id) VALUES (?, ?)",
      ).run(id, plateformeId);
    }
  }

  /** Runs `write` in a transaction: all of it is written, or nothing. */
  function inTransaction<T>(write: () => T): T {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = write();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  return {
    /** The Recherches still there, archived ones aside. */
    list(): SearchRow[] {
      return rowsOf("WHERE searches.archived_at IS NULL");
    },

    /** The archived Recherches, for the statistics. */
    archived(): SearchRow[] {
      return rowsOf("WHERE searches.archived_at IS NOT NULL");
    },

    /** A Recherche still there; `undefined` once archived. */
    get(id: number): SearchRow | undefined {
      return rowsOf(
        "WHERE searches.id = ? AND searches.archived_at IS NULL",
        id,
      )[0];
    },

    create(input: SearchInput): number {
      const criteria = criteriaSchema.parse(input.criteria);
      const at = now();
      return inTransaction(() => {
        const id = Number(
          db
            .prepare(
              "INSERT INTO searches (name, criteria, paused, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
            )
            .run(
              input.name,
              JSON.stringify(criteria),
              input.paused ? 1 : 0,
              at,
              at,
            ).lastInsertRowid,
        );
        setPlateformes(id, input.plateformeIds);
        return id;
      });
    },

    /** Replaces what is set of a Recherche still there; `false` if it is not. */
    update(id: number, input: SearchInput): boolean {
      const criteria = criteriaSchema.parse(input.criteria);
      return inTransaction(() => {
        const changed = db
          .prepare(
            "UPDATE searches SET name = ?, criteria = ?, paused = ?, updated_at = ? WHERE id = ? AND archived_at IS NULL",
          )
          .run(
            input.name,
            JSON.stringify(criteria),
            input.paused ? 1 : 0,
            now(),
            id,
          ).changes;
        if (Number(changed) === 0) return false;
        setPlateformes(id, input.plateformeIds);
        return true;
      });
    },

    /**
     * Deletes a Recherche for good when no Annonce came from it; archives it otherwise,
     * so that it still counts in the statistics. `undefined` if it is not there.
     */
    remove(id: number): "deleted" | "archived" | undefined {
      return inTransaction(() => {
        const row = rowsOf(
          "WHERE searches.id = ? AND searches.archived_at IS NULL",
          id,
        )[0];
        if (!row) return undefined;
        if (row.annonceCount > 0) {
          db.prepare(
            "UPDATE searches SET archived_at = ?, updated_at = ? WHERE id = ?",
          ).run(now(), now(), id);
          return "archived";
        }
        db.prepare("DELETE FROM search_plateformes WHERE search_id = ?").run(
          id,
        );
        db.prepare("DELETE FROM search_seen WHERE search_id = ?").run(id);
        db.prepare("DELETE FROM search_runs WHERE search_id = ?").run(id);
        db.prepare("DELETE FROM searches WHERE id = ?").run(id);
        return "deleted";
      });
    },

    /** Which Recherche found which Annonce, archived Recherches included. */
    foundBy(): { annonceId: number; searchId: number }[] {
      return z
        .array(z.object({ annonce_id: z.number(), search_id: z.number() }))
        .parse(
          db
            .prepare("SELECT annonce_id, search_id FROM annonce_searches")
            .all(),
        )
        .map((row) => ({ annonceId: row.annonce_id, searchId: row.search_id }));
    },

    /** Records that a Recherche met an offer; not for a Recherche deleted in the meantime. */
    met(searchId: number, plateformeId: number, externalId: string) {
      db.prepare(
        "INSERT OR IGNORE INTO search_seen (search_id, plateforme_id, external_id) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM searches WHERE id = ?)",
      ).run(searchId, plateformeId, externalId, searchId);
    },

    /** How many offers each Recherche met, by identifier. */
    seenCounts(): Map<number, number> {
      return new Map(
        z
          .array(z.object({ search_id: z.number(), count: z.number() }))
          .parse(
            db
              .prepare(
                "SELECT search_id, COUNT(*) AS count FROM search_seen GROUP BY search_id",
              )
              .all(),
          )
          .map((row) => [row.search_id, row.count]),
      );
    },

    /** Every Recherche, archived ones included, by identifier: to name an origin. */
    all(): SearchRow[] {
      return rowsOf("");
    },

    /**
     * Records that a Recherche found an Annonce (once, however often it finds it); not
     * for a Recherche deleted in the meantime.
     */
    link(annonceId: number, searchId: number) {
      db.prepare(
        "INSERT OR IGNORE INTO annonce_searches (annonce_id, search_id) SELECT ?, ? WHERE EXISTS (SELECT 1 FROM searches WHERE id = ?)",
      ).run(annonceId, searchId, searchId);
    },
  };
}

export type SearchStore = ReturnType<typeof openSearchStore>;

/** The Recherches of the site's database (the same connection as the Corpus). */
export function searchStore(): SearchStore {
  return openSearchStore(corpusStore().connection());
}
