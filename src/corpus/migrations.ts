import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { firstPlateformes, plateformeOf } from "../generator/plateforme.ts";
import { launchesByDay } from "./search-launch-days.ts";

/**
 * Les migrations du schéma de la base, dans l'ordre : la migration n°1 est la première
 * de la liste. `PRAGMA user_version` retient le numéro de la dernière appliquée.
 * Une migration publiée ne se modifie plus : on en ajoute une nouvelle à la fin.
 * Exception : la n°2 a été rendue rejouable (2026-10-29), sans changer son effet, pour
 * survivre à une ancienne version du code qui aurait remis `user_version` à 1.
 */
/**
 * A migration: SQL, or a function when SQL alone cannot be replayed safely (SQLite has
 * no `ADD COLUMN IF NOT EXISTS`).
 */
export type Migration = string | ((db: DatabaseSync) => void);

export const migrations: Migration[] = [
  // 1. Une table par entité. Le Profil et le Contact n'ont qu'une ligne ; les autres
  // entités sont ordonnées par `position` et portent une Visibilité.
  `
  CREATE TABLE profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE contact (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  ${["skills", "experiences", "education", "projects"]
    .map(
      (table) => `
  CREATE TABLE ${table} (
    id TEXT PRIMARY KEY,
    position INTEGER NOT NULL,
    visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'prive')),
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
    )
    .join("\n")}
  `,
  // 2. Skill categories become data (ADR 0007). No Visibility: a category shows on the
  // site as soon as it has a public Skill. An existing Corpus gets today's five; a new
  // database gets its own when seeded. Written out in full: a published migration never
  // changes, even if the defaults of the code do.
  `
  CREATE TABLE IF NOT EXISTS skill_categories (
    id TEXT PRIMARY KEY,
    position INTEGER NOT NULL,
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  INSERT INTO skill_categories (id, position, data, updated_at)
  SELECT id, position, data, datetime('now') FROM (
    SELECT 'frontend' AS id, 0 AS position, '{"id":"frontend","label":{"fr":"Frontend","en":"Frontend"},"symbol":"</>","nature":"skills","aliases":["front","front end"]}' AS data
    UNION ALL SELECT 'backend', 1, '{"id":"backend","label":{"fr":"Backend","en":"Backend"},"symbol":"{ }","nature":"skills","aliases":["back","back end"]}'
    UNION ALL SELECT 'tooling', 2, '{"id":"tooling","label":{"fr":"Outillage","en":"Tooling"},"symbol":">_","nature":"skills","aliases":["outils","tools"]}'
    UNION ALL SELECT 'language', 3, '{"id":"language","label":{"fr":"Langues","en":"Languages"},"symbol":"Aa","nature":"languages"}'
    UNION ALL SELECT 'business', 4, '{"id":"business","label":{"fr":"Métier","en":"Business"},"symbol":"§","nature":"business","aliases":["métiers"]}'
  )
  WHERE EXISTS (SELECT 1 FROM profile)
    AND NOT EXISTS (SELECT 1 FROM skill_categories);
  `,
  // 3. The CV generator (step 2): the Cibles a CV is written for, the CV themselves
  // (content and report as JSON, checked by Zod in the code), and the Journal of what
  // happens to a CV (ADR 0006: append-only).
  `
  CREATE TABLE IF NOT EXISTS cibles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS cvs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    origin TEXT NOT NULL CHECK (origin IN ('generated', 'imported')),
    cible_id INTEGER REFERENCES cibles (id),
    status TEXT NOT NULL CHECK (status IN ('draft', 'frozen')),
    generation TEXT NOT NULL CHECK (generation IN ('running', 'done', 'failed', 'cancelled')),
    content TEXT,
    report TEXT,
    model TEXT,
    input_tokens INTEGER,
    output_tokens INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS journal (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cv_id INTEGER REFERENCES cvs (id),
    type TEXT NOT NULL,
    data TEXT NOT NULL DEFAULT '{}',
    declared_at TEXT NOT NULL,
    recorded_at TEXT NOT NULL
  );
  `,
  // 4. A generation runs in the background (ADR 0005): the step it has reached.
  (db) => {
    const columns = db.prepare("PRAGMA table_info(cvs)").all();
    if (!columns.some((column) => column.name === "step")) {
      db.exec("ALTER TABLE cvs ADD COLUMN step TEXT");
    }
  },
  // 5. The Annonces a CV is written for: the text kept as it was, what was detected
  // and checked. A CV refers to an Annonce or to a Cible, never both.
  (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS annonces (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        text TEXT NOT NULL,
        url TEXT,
        extraction TEXT NOT NULL CHECK (extraction IN ('pasted', 'json-ld', 'page-text')),
        company TEXT,
        title TEXT NOT NULL,
        keywords TEXT NOT NULL DEFAULT '[]',
        posted_at TEXT,
        created_at TEXT NOT NULL
      );
    `);
    const columns = db.prepare("PRAGMA table_info(cvs)").all();
    if (!columns.some((column) => column.name === "annonce_id")) {
      db.exec(
        "ALTER TABLE cvs ADD COLUMN annonce_id INTEGER REFERENCES annonces (id)",
      );
    }
  },
  // 6. The Plateformes where Annonces are published (ticket 12), known by the domains
  // of their links: the common ones to start with, then the Annonces already saved
  // linked to theirs by their link.
  (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS plateformes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        domains TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL
      );
    `);
    const columns = db.prepare("PRAGMA table_info(annonces)").all();
    if (!columns.some((column) => column.name === "plateforme_id")) {
      db.exec(
        "ALTER TABLE annonces ADD COLUMN plateforme_id INTEGER REFERENCES plateformes (id)",
      );
    }
    const at = new Date().toISOString();
    for (const plateforme of firstPlateformes) {
      db.prepare(
        "INSERT INTO plateformes (name, domains, created_at) SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM plateformes WHERE name = ?)",
      ).run(
        plateforme.name,
        JSON.stringify(plateforme.domains),
        at,
        plateforme.name,
      );
    }
    const plateformes = db
      .prepare("SELECT id, domains FROM plateformes")
      .all()
      .map((row) => ({
        id: Number(row.id),
        domains: z.array(z.string()).parse(JSON.parse(String(row.domains))),
      }));
    const annonces = db
      .prepare(
        "SELECT id, url FROM annonces WHERE url IS NOT NULL AND plateforme_id IS NULL",
      )
      .all();
    for (const annonce of annonces) {
      const plateforme = plateformeOf(plateformes, String(annonce.url));
      if (plateforme) {
        db.prepare("UPDATE annonces SET plateforme_id = ? WHERE id = ?").run(
          plateforme.id,
          Number(annonce.id),
        );
      }
    }
  },
  // 7. A CV frozen keeps its files as sent (ticket 08), named in the folder of the
  // CV; a copy knows the CV it was duplicated from.
  (db) => {
    const columns = db.prepare("PRAGMA table_info(cvs)").all();
    for (const [name, type] of [
      ["pdf_file", "TEXT"],
      ["docx_file", "TEXT"],
      ["frozen_at", "TEXT"],
      ["copied_from", "INTEGER REFERENCES cvs (id)"],
    ]) {
      if (!columns.some((column) => column.name === name)) {
        db.exec(`ALTER TABLE cvs ADD COLUMN ${name} ${type}`);
      }
    }
  },
  // 8. The Annonce becomes the entry point of the tracking (ADR 0009): a status of its
  // own and the date it last changed. The Annonces already saved are to be dealt with.
  (db) => {
    const columns = db.prepare("PRAGMA table_info(annonces)").all();
    if (!columns.some((column) => column.name === "status")) {
      db.exec(
        "ALTER TABLE annonces ADD COLUMN status TEXT NOT NULL DEFAULT 'a-traiter' CHECK (status IN ('a-traiter', 'retenue', 'ecartee', 'non-retenue', 'expiree'))",
      );
    }
    if (!columns.some((column) => column.name === "status_at")) {
      db.exec("ALTER TABLE annonces ADD COLUMN status_at TEXT");
    }
    db.exec(
      "UPDATE annonces SET status_at = created_at WHERE status_at IS NULL",
    );
  },
  // 9. The Candidatures (step 3): an answer to an Annonce (one at most for each), a
  // Candidature spontanée or a Transmission. Their status and its declared date are
  // copied from the Journal, whose events now belong to a CV or to a Candidature.
  (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS candidatures (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL CHECK (type IN ('annonce', 'spontanee', 'transmission')),
        annonce_id INTEGER REFERENCES annonces (id),
        recipient TEXT,
        title TEXT,
        status TEXT NOT NULL CHECK (status IN ('a-envoyer', 'envoyee', 'relancee', 'entretien', 'refusee', 'offre', 'abandonnee')),
        status_at TEXT NOT NULL,
        sent_at TEXT,
        cv_id INTEGER REFERENCES cvs (id),
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS candidatures_annonce
        ON candidatures (annonce_id) WHERE annonce_id IS NOT NULL;
    `);
    const columns = db.prepare("PRAGMA table_info(journal)").all();
    if (!columns.some((column) => column.name === "candidature_id")) {
      db.exec(
        "ALTER TABLE journal ADD COLUMN candidature_id INTEGER REFERENCES candidatures (id)",
      );
    }
  },
  // 10. The Réglages of the Backoffice (ticket 09): one row per setting, its value as
  // JSON, checked by Zod in the code; a setting never saved takes its default.
  `
  CREATE TABLE IF NOT EXISTS reglages (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  `,
  // 11. The Annonces of the Candidatures imported from a CSV (ticket 11): their text was
  // never archived, kept empty and said so.
  (db) => {
    const columns = db.prepare("PRAGMA table_info(annonces)").all();
    if (!columns.some((column) => column.name === "archived")) {
      db.exec(
        "ALTER TABLE annonces ADD COLUMN archived INTEGER NOT NULL DEFAULT 1 CHECK (archived IN (0, 1))",
      );
    }
  },
  // 12. The Recherches (automatic search, ticket 02): their criteria as JSON, checked by
  // Zod in the code, the Plateformes each one queries, and the Annonces each one found.
  // A Recherche some Annonce came from is archived instead of deleted.
  `
  CREATE TABLE IF NOT EXISTS searches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    criteria TEXT NOT NULL,
    paused INTEGER NOT NULL DEFAULT 0 CHECK (paused IN (0, 1)),
    archived_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS search_plateformes (
    search_id INTEGER NOT NULL REFERENCES searches (id),
    plateforme_id INTEGER NOT NULL REFERENCES plateformes (id),
    PRIMARY KEY (search_id, plateforme_id)
  );
  CREATE TABLE IF NOT EXISTS annonce_searches (
    annonce_id INTEGER NOT NULL REFERENCES annonces (id),
    search_id INTEGER NOT NULL REFERENCES searches (id),
    PRIMARY KEY (annonce_id, search_id)
  );
  `,
  // 13. The Date limite of an Annonce (automatic search, ticket 03): the last day to
  // answer, when the offer gives it.
  (db) => {
    const columns = db.prepare("PRAGMA table_info(annonces)").all();
    if (!columns.some((column) => column.name === "deadline")) {
      db.exec("ALTER TABLE annonces ADD COLUMN deadline TEXT");
    }
  },
  // 14. What the daily search remembers (ticket 04): every Offre vue, imported or not
  // and why, so that none comes back; and each run of a Recherche on a Plateforme.
  `
  CREATE TABLE IF NOT EXISTS seen_offers (
    plateforme_id INTEGER NOT NULL REFERENCES plateformes (id),
    external_id TEXT NOT NULL,
    url TEXT NOT NULL,
    first_seen_at TEXT NOT NULL,
    outcome TEXT NOT NULL CHECK (outcome IN ('imported', 'closed', 'excluded-word', 'excluded-company', 'detail-failed')),
    annonce_id INTEGER REFERENCES annonces (id),
    PRIMARY KEY (plateforme_id, external_id)
  );
  CREATE TABLE IF NOT EXISTS search_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at TEXT NOT NULL,
    finished_at TEXT NOT NULL,
    search_id INTEGER NOT NULL REFERENCES searches (id),
    plateforme_id INTEGER NOT NULL REFERENCES plateformes (id),
    seen INTEGER NOT NULL,
    created INTEGER NOT NULL,
    rejected INTEGER NOT NULL,
    error TEXT
  );
  `,
  // 15. The offers each Recherche met (ticket 06): its « offres vues », counted once
  // however often they come back, and kept when the runs are forgotten.
  `
  CREATE TABLE IF NOT EXISTS search_seen (
    search_id INTEGER NOT NULL REFERENCES searches (id),
    plateforme_id INTEGER NOT NULL REFERENCES plateformes (id),
    external_id TEXT NOT NULL,
    PRIMARY KEY (search_id, plateforme_id, external_id)
  );
  `,
  // 16. The Recherches themselves (manual search, ADR 0011): each pass, manual or job,
  // is a row, and each run belongs to one. The runs from before become one Recherche
  // « job » per day in Paris.
  (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS search_launches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        started_at TEXT NOT NULL,
        finished_at TEXT,
        trigger TEXT NOT NULL CHECK (trigger IN ('manual', 'job'))
      );
    `);
    const columns = db.prepare("PRAGMA table_info(search_runs)").all();
    if (columns.some((column) => column.name === "launch_id")) return;
    db.exec("ALTER TABLE search_runs ADD COLUMN launch_id INTEGER");
    const runs = z
      .array(
        z.object({
          id: z.number(),
          started_at: z.string(),
          finished_at: z.string(),
        }),
      )
      .parse(
        db
          .prepare(
            "SELECT id, started_at, finished_at FROM search_runs ORDER BY id",
          )
          .all(),
      );
    for (const launch of launchesByDay(runs)) {
      const { lastInsertRowid } = db
        .prepare(
          "INSERT INTO search_launches (started_at, finished_at, trigger) VALUES (?, ?, 'job')",
        )
        .run(launch.started_at, launch.finished_at);
      for (const runId of launch.runIds) {
        db.prepare("UPDATE search_runs SET launch_id = ? WHERE id = ?").run(
          lastInsertRowid,
          runId,
        );
      }
    }
    // SQLite cannot make a column NOT NULL in place: the table is rebuilt.
    db.exec(`
      CREATE TABLE search_runs_next (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        launch_id INTEGER NOT NULL REFERENCES search_launches (id),
        started_at TEXT NOT NULL,
        finished_at TEXT NOT NULL,
        search_id INTEGER NOT NULL REFERENCES searches (id),
        plateforme_id INTEGER NOT NULL REFERENCES plateformes (id),
        seen INTEGER NOT NULL,
        created INTEGER NOT NULL,
        rejected INTEGER NOT NULL,
        error TEXT
      );
      INSERT INTO search_runs_next (id, launch_id, started_at, finished_at, search_id, plateforme_id, seen, created, rejected, error)
        SELECT id, launch_id, started_at, finished_at, search_id, plateforme_id, seen, created, rejected, error FROM search_runs;
      DROP TABLE search_runs;
      ALTER TABLE search_runs_next RENAME TO search_runs;
    `);
  },
  // 17. What each offer says of its ways of working and its contracts, by its
  // Plateforme or read in its text by the LLM (ADR 0013): read once, for every Profil.
  `
  CREATE TABLE IF NOT EXISTS offer_readings (
    plateforme_id INTEGER NOT NULL REFERENCES plateformes (id),
    external_id TEXT NOT NULL,
    work_modes TEXT NOT NULL,
    contracts TEXT NOT NULL,
    read_at TEXT NOT NULL,
    PRIMARY KEY (plateforme_id, external_id)
  );
  `,
  // 18. What the readings of the offers cost in each run (ADR 0013): the model, and the
  // tokens of every reading of the run together.
  (db) => {
    const columns = db.prepare("PRAGMA table_info(search_runs)").all();
    if (columns.some((column) => column.name === "model")) return;
    db.exec(`
      ALTER TABLE search_runs ADD COLUMN model TEXT;
      ALTER TABLE search_runs ADD COLUMN input_tokens INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE search_runs ADD COLUMN output_tokens INTEGER NOT NULL DEFAULT 0;
    `);
  },
  // 19. Jooble, a Plateforme with a Connecteur (ADR 0014), unless Alexandra added it.
  (db) => {
    db.prepare(
      "INSERT INTO plateformes (name, domains, created_at) SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM plateformes WHERE lower(name) = lower(?))",
    ).run(
      "Jooble",
      JSON.stringify(["jooble.org"]),
      new Date().toISOString(),
      "Jooble",
    );
  },
  // 20. The Motif (2026-12-17): why Alexandra set an Annonce aside or did not keep it,
  // if she noted it. It lives with the status it explains.
  (db) => {
    const columns = db.prepare("PRAGMA table_info(annonces)").all();
    if (columns.some((column) => column.name === "status_reason")) return;
    db.exec("ALTER TABLE annonces ADD COLUMN status_reason TEXT");
  },
  // 21. The Lettre de motivation and the Message d'accompagnement of a Candidature
  // (ADR 0017): its Précisions, and one text per format at most, with where its
  // writing stands, what it cost and the Faits it cites.
  (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS candidature_texts (
        candidature_id INTEGER NOT NULL REFERENCES candidatures (id),
        kind TEXT NOT NULL CHECK (kind IN ('letter', 'message')),
        text TEXT NOT NULL DEFAULT '',
        generation TEXT NOT NULL CHECK (generation IN ('running', 'done', 'failed', 'cancelled')),
        error TEXT,
        report TEXT NOT NULL DEFAULT '{"facts":[],"removed":[]}',
        model TEXT,
        input_tokens INTEGER NOT NULL DEFAULT 0,
        output_tokens INTEGER NOT NULL DEFAULT 0,
        -- How many times it was written: a new writing replaces what the page shows.
        version INTEGER NOT NULL DEFAULT 0,
        -- Edited by hand since it was written.
        edited INTEGER NOT NULL DEFAULT 0,
        -- The letter's PDF kept as sent, in the folder of the CV files.
        file TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (candidature_id, kind)
      );
    `);
    const columns = db.prepare("PRAGMA table_info(candidatures)").all();
    if (columns.some((column) => column.name === "precisions")) return;
    db.exec(
      "ALTER TABLE candidatures ADD COLUMN precisions TEXT NOT NULL DEFAULT ''",
    );
  },
  // 22: the Annonce of a Candidature is published by an Intermédiaire, the employer unnamed.
  (db) => {
    const columns = db.prepare("PRAGMA table_info(candidatures)").all();
    if (columns.some((column) => column.name === "via_intermediary")) return;
    db.exec(
      "ALTER TABLE candidatures ADD COLUMN via_intermediary INTEGER NOT NULL DEFAULT 0",
    );
  },
];
