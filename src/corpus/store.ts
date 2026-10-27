import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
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
  close(): void;
};

const collections = ["skills", "experiences", "education", "projects"] as const;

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

  // Plusieurs processus peuvent ouvrir la base en même temps (le build de Next) :
  // la version est relue une fois le verrou d'écriture pris.
  transaction(() => {
    const { user_version: version } = db
      .prepare("PRAGMA user_version")
      .get() as { user_version: number };
    for (const [index, migration] of migrations.entries()) {
      if (index < version) continue;
      db.exec(migration);
    }
    db.exec(`PRAGMA user_version = ${migrations.length}`);
  });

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
    const list = (table: (typeof collections)[number]) =>
      (
        db
          .prepare(`SELECT data, visibility FROM ${table} ORDER BY position`)
          .all() as { data: string; visibility: string }[]
      ).map((row) => ({ ...JSON.parse(row.data), visibility: row.visibility }));
    complete = corpusSchema.parse({
      profile: single("profile"),
      contact: single("contact"),
      skills: list("skills"),
      experiences: list("experiences"),
      education: list("education"),
      projects: list("projects"),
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
      for (const table of collections) {
        const insert = db.prepare(
          `INSERT INTO ${table} (id, position, visibility, data, updated_at) VALUES (?, ?, ?, ?, ?)`,
        );
        corpus[table].forEach(({ visibility, ...entry }, position) => {
          insert.run(
            entry.id,
            position,
            visibility,
            JSON.stringify(entry),
            now,
          );
        });
      }
    });
    complete = undefined;
    publicOnly = undefined;
  }

  function saveSingle(key: "profile" | "contact", value: unknown) {
    const corpus = corpusSchema.parse({ ...readComplete(), [key]: value });
    db.prepare(`UPDATE ${key} SET data = ?, updated_at = ? WHERE id = 1`).run(
      JSON.stringify(corpus[key]),
      new Date().toISOString(),
    );
    complete = undefined;
    publicOnly = undefined;
  }

  return {
    readComplete,
    readPublic,
    isEmpty,
    seed,
    saveSingle,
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
