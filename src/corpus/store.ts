import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { migrations } from "./migrations.ts";
import {
  type Corpus,
  type CorpusInput,
  corpusSchema,
  type PublicCorpus,
  toPublicCorpus,
} from "./schema.ts";

/**
 * Le Corpus en base SQLite (voir l'ADR 0004). C'est le seul module qui parle à la base :
 * `node:sqlite` est encore expérimental, son API pourrait changer.
 */
export type CorpusStore = {
  /** Le Corpus complet, public et privé, validé par Zod. */
  readComplete(): Corpus;
  /** Le Corpus public, tiré du Corpus complet. */
  readPublic(): PublicCorpus;
  isEmpty(): boolean;
  /** Charge un Corpus complet dans une base vide ; refuse d'écraser une base non vide. */
  seed(input: CorpusInput): void;
  /**
   * Remplace le Profil ou le Contact, après validation du Corpus complet qui en résulte.
   * Lève l'erreur Zod, dont les chemins commencent par `profile` ou `contact`.
   */
  saveSingle(key: "profile" | "contact", value: unknown): void;
  /** Replaces the Profile and the Contact together: both are written, or neither. */
  saveSingles(values: { profile?: unknown; contact?: unknown }): void;
  /**
   * Remplace toute une collection, dans l'ordre donné, après validation du Corpus complet
   * qui en résulte. Lève l'erreur Zod, dont les chemins commencent par la collection.
   */
  saveCollection(collection: Collection, entries: unknown[]): void;
  /** Replaces several collections at once: all are written, or none. */
  saveCollections(changes: Partial<Record<Collection, unknown[]>>): void;
  /** Writes a consistent copy of the database to `file`, even while the site writes to it. */
  backupTo(file: string): void;
  /**
   * Replaces the whole database with the one in `file`, even while the site holds it open.
   * The site keeps serving what it has cached until it is rebuilt.
   */
  restoreFrom(file: string): Promise<void>;
  /**
   * The connection itself, for the other stores of the same database (the CV generated,
   * the Journal): they share its migrations, and an in-memory database exists in one
   * connection only. Nothing else uses it.
   */
  connection(): DatabaseSync;
  close(): void;
};

export const collections = [
  "skillCategories",
  "skills",
  "experiences",
  "education",
  "projects",
] as const;

/**
 * Les entités du Corpus qui sont des listes ordonnées ; toutes portent une Visibilité
 * par élément, sauf les Catégories de Compétences.
 */
export type Collection = (typeof collections)[number];

/** The table of each collection. */
const tables: Record<Collection, string> = {
  skillCategories: "skill_categories",
  skills: "skills",
  experiences: "experiences",
  education: "education",
  projects: "projects",
};

/** Whether the elements of the collection have a Visibility, kept in its own column. */
const hasVisibility = (collection: Collection) =>
  collection !== "skillCategories";

/** An element as stored: its Visibility (if any) in a column, the rest as JSON. */
function rowsOf(corpus: Corpus, collection: Collection) {
  const entries: { id: string; visibility?: string }[] = corpus[collection];
  return entries.map(({ visibility, ...entry }) => ({
    id: entry.id,
    visibility: visibility ?? null,
    data: JSON.stringify(entry),
  }));
}

export function openCorpusStore(path: string): CorpusStore {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA busy_timeout = 5000");
  db.exec("PRAGMA journal_mode = WAL");

  function transaction(work: () => void) {
    db.exec("BEGIN IMMEDIATE");
    try {
      work();
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  function readVersion() {
    const { user_version: version } = db
      .prepare("PRAGMA user_version")
      .get() as { user_version: number };
    // An older version of the code would set the version back, and a later deploy would
    // replay migrations over tables that exist: better to refuse to start.
    if (version > migrations.length) {
      throw new Error(
        `La base ${path} est en version ${version}, plus récente que ce code (${migrations.length}) : déployer le code à jour, ou restaurer une sauvegarde de cette version.`,
      );
    }
    return version;
  }

  // Many processes open the database at once (each worker of the Next build): an
  // up-to-date database is opened without the write lock and without writing, or the
  // workers queue behind one another until the last ones give up ("database is locked").
  if (readVersion() < migrations.length) {
    transaction(() => {
      // Read again once the write lock is held: another process may have migrated.
      const version = readVersion();
      if (version === migrations.length) return;
      for (const [index, migration] of migrations.entries()) {
        if (index < version) continue;
        if (typeof migration === "function") migration(db);
        else db.exec(migration);
      }
      db.exec(`PRAGMA user_version = ${migrations.length}`);
    });
  }

  function insertRow(
    collection: Collection,
    row: { id: string; visibility: string | null; data: string },
    position: number,
    updatedAt: string,
  ) {
    if (hasVisibility(collection)) {
      db.prepare(
        `INSERT INTO ${tables[collection]} (id, position, visibility, data, updated_at) VALUES (?, ?, ?, ?, ?)`,
      ).run(row.id, position, row.visibility ?? "public", row.data, updatedAt);
    } else {
      db.prepare(
        `INSERT INTO ${tables[collection]} (id, position, data, updated_at) VALUES (?, ?, ?, ?)`,
      ).run(row.id, position, row.data, updatedAt);
    }
  }

  // Les deux lectures sont gardées en mémoire jusqu'à la prochaine écriture.
  let complete: Corpus | undefined;
  let publicOnly: PublicCorpus | undefined;

  function isEmpty(): boolean {
    return !db.prepare("SELECT 1 FROM profile").get();
  }

  function readComplete(): Corpus {
    if (complete) return complete;
    if (isEmpty()) {
      throw new Error(
        `La base ${path} ne contient pas de Corpus : lancer \`pnpm seed\`.`,
      );
    }
    const single = (table: "profile" | "contact") =>
      JSON.parse(
        (db.prepare(`SELECT data FROM ${table}`).get() as { data: string })
          .data,
      );
    // La Visibilité vit dans sa colonne, pas dans le JSON de l'élément.
    const list = (collection: Collection) =>
      (
        db
          .prepare(
            hasVisibility(collection)
              ? `SELECT data, visibility FROM ${tables[collection]} ORDER BY position`
              : `SELECT data FROM ${tables[collection]} ORDER BY position`,
          )
          .all() as { data: string; visibility?: string }[]
      ).map((row) => ({
        ...JSON.parse(row.data),
        ...(row.visibility ? { visibility: row.visibility } : {}),
      }));
    complete = corpusSchema.parse({
      profile: single("profile"),
      contact: single("contact"),
      ...Object.fromEntries(
        collections.map((collection) => [collection, list(collection)]),
      ),
    });
    return complete;
  }

  function readPublic(): PublicCorpus {
    publicOnly ??= toPublicCorpus(readComplete());
    return publicOnly;
  }

  function seed(input: CorpusInput) {
    const corpus = corpusSchema.parse(input);
    const now = new Date().toISOString();
    transaction(() => {
      if (!isEmpty()) {
        throw new Error(
          `La base ${path} contient déjà un Corpus : le seed ne l'écrase pas.`,
        );
      }
      for (const table of ["profile", "contact"] as const) {
        db.prepare(
          `INSERT INTO ${table} (id, data, updated_at) VALUES (1, ?, ?)`,
        ).run(JSON.stringify(corpus[table]), now);
      }
      for (const collection of collections) {
        // An empty database already has today's categories only if it held a Corpus.
        db.exec(`DELETE FROM ${tables[collection]}`);
        rowsOf(corpus, collection).forEach((row, position) => {
          insertRow(collection, row, position, now);
        });
      }
    });
    complete = undefined;
    publicOnly = undefined;
  }

  function saveSingle(key: "profile" | "contact", value: unknown) {
    saveSingles(key === "profile" ? { profile: value } : { contact: value });
  }

  function saveSingles(values: { profile?: unknown; contact?: unknown }) {
    const corpus = corpusSchema.parse({ ...readComplete(), ...values });
    const now = new Date().toISOString();
    transaction(() => {
      for (const key of ["profile", "contact"] as const) {
        if (!(key in values)) continue;
        db.prepare(
          `UPDATE ${key} SET data = ?, updated_at = ? WHERE id = 1`,
        ).run(JSON.stringify(corpus[key]), now);
      }
    });
    complete = undefined;
    publicOnly = undefined;
  }

  function saveCollection(collection: Collection, entries: unknown[]) {
    saveCollections({ [collection]: entries });
  }

  function saveCollections(changes: Partial<Record<Collection, unknown[]>>) {
    const corpus = corpusSchema.parse({ ...readComplete(), ...changes });
    const now = new Date().toISOString();
    const changed = collections.filter((collection) => collection in changes);
    const previous = new Map(
      changed.map((collection) => [
        collection,
        new Map(
          (
            db
              .prepare(
                hasVisibility(collection)
                  ? `SELECT id, visibility, data, updated_at FROM ${tables[collection]}`
                  : `SELECT id, data, updated_at FROM ${tables[collection]}`,
              )
              .all() as {
              id: string;
              visibility?: string;
              data: string;
              updated_at: string;
            }[]
          ).map((row) => [row.id, row]),
        ),
      ]),
    );
    transaction(() => {
      for (const collection of changed) {
        db.exec(`DELETE FROM ${tables[collection]}`);
        rowsOf(corpus, collection).forEach((row, position) => {
          const before = previous.get(collection)?.get(row.id);
          // Un élément seulement déplacé garde sa date de modification.
          const unchanged =
            before?.data === row.data &&
            (before.visibility ?? null) === row.visibility;
          insertRow(
            collection,
            row,
            position,
            unchanged ? before.updated_at : now,
          );
        });
      }
    });
    complete = undefined;
    publicOnly = undefined;
  }

  function backupTo(file: string) {
    db.prepare("VACUUM INTO ?").run(file);
  }

  async function restoreFrom(file: string) {
    const source = new DatabaseSync(file, { readOnly: true });
    try {
      await backup(source, path);
    } finally {
      source.close();
    }
    complete = undefined;
    publicOnly = undefined;
  }

  return {
    readComplete,
    readPublic,
    isEmpty,
    seed,
    saveSingle,
    saveSingles,
    saveCollection,
    saveCollections,
    backupTo,
    restoreFrom,
    connection: () => db,
    close: () => db.close(),
  };
}

const storeKey = Symbol.for("cv.corpusStore");

/**
 * La base du site, ouverte une seule fois par processus, au chemin donné par
 * `DATABASE_PATH` (`~/data/cv/cv.db` en production, hors du dossier du site).
 */
export function corpusStore(): CorpusStore {
  const scope = globalThis as { [storeKey]?: CorpusStore };
  if (!scope[storeKey]) {
    const path = process.env.DATABASE_PATH;
    if (!path) {
      throw new Error(
        "DATABASE_PATH n'est pas défini : voir `.env.example` et le README.",
      );
    }
    scope[storeKey] = openCorpusStore(path);
  }
  return scope[storeKey];
}

/** Le Corpus public, tel que l'API le sert. */
export function readPublicCorpus(): PublicCorpus {
  return corpusStore().readPublic();
}
