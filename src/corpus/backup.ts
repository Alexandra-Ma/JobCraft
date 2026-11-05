import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { z } from "zod";
import { generatorDumpSchema, loadGenerator } from "./generator-backup.ts";
import { type Corpus, corpusSchema } from "./schema.ts";
import { type CorpusStore, openCorpusStore } from "./store.ts";

/** How many daily backups are kept. */
export const backupRetention = 7;

const backupName = /^\d{4}-\d{2}-\d{2}$/;

/** The calendar day in Paris, `YYYY-MM-DD`: names the backups and the exports. */
export function parisDay(date: Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(
    date,
  );
}

/**
 * The backups folder: `BACKUPS_DIR`, otherwise `backups/` next to the database
 * (`~/data/cv/backups/` in production).
 */
export function backupsDir(): string {
  if (process.env.BACKUPS_DIR) return process.env.BACKUPS_DIR;
  const database = process.env.DATABASE_PATH;
  if (!database || database === ":memory:") {
    throw new Error("BACKUPS_DIR n'est pas défini (ni DATABASE_PATH).");
  }
  return join(dirname(database), "backups");
}

/** Whether today's backup (the day in Paris of `date`) is in `backups` (ADR 0012). */
export function backupDoneOn(backups: string, date: Date): boolean {
  return existsSync(join(backups, parisDay(date)));
}

/** The folders of files kept beside the database: the images and the CV files. */
type Files = { uploads: string; cvs: string };

/**
 * Copies the database, the uploads and the CV files into `<backups>/<day>/`, then
 * deletes all but the `backupRetention` most recent backups. A second backup on the
 * same day replaces the first.
 */
export function createBackup(
  store: CorpusStore,
  { uploads, cvs, backups, date }: Files & { backups: string; date: Date },
): { dir: string; deleted: string[] } {
  const dir = join(backups, parisDay(date));
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  // Database first: images are never deleted and a CV's files are written before it
  // is frozen, so every file it references is already on disk when the folders are copied.
  store.backupTo(join(dir, "cv.db"));
  if (existsSync(uploads)) {
    cpSync(uploads, join(dir, "uploads"), { recursive: true });
  }
  if (existsSync(cvs)) {
    cpSync(cvs, join(dir, "cvs"), { recursive: true });
  }
  const deleted = readdirSync(backups)
    .filter((name) => backupName.test(name))
    .sort()
    .slice(0, -backupRetention);
  for (const name of deleted) {
    rmSync(join(backups, name), { recursive: true, force: true });
  }
  return { dir, deleted };
}

function removeDatabase(file: string) {
  for (const suffix of ["", "-wal", "-shm"])
    rmSync(`${file}${suffix}`, { force: true });
}

/** A JSON export: the complete Corpus and, since the CV generator, what it holds. */
const exportSchema = z.object({ generator: generatorDumpSchema.optional() });

/**
 * Replaces the Corpus and the generator's data with a backup folder (database, images
 * and CV files), a database file (`avant-restauration.db`, to undo a restore) or a JSON
 * export (an export from before the generator leaves no CV).
 * The source is first loaded and validated in a staging database inside `work`, so an
 * invalid source changes nothing; the current database is then kept in
 * `<work>/avant-restauration.db` before being replaced.
 */
export async function restoreCorpus(
  store: CorpusStore,
  source: string,
  { uploads, cvs, work }: Files & { work: string },
): Promise<{ corpus: Corpus; previous: string }> {
  const staging = join(work, "restauration.db");
  removeDatabase(staging);
  if (source.endsWith(".json")) {
    const exported = JSON.parse(readFileSync(source, "utf8"));
    const { generator } = exportSchema.parse(exported);
    const staged = openCorpusStore(staging);
    try {
      staged.seed(corpusSchema.parse(exported));
      if (generator) loadGenerator(staged.connection(), generator);
    } finally {
      staged.close();
    }
  } else {
    cpSync(source.endsWith(".db") ? source : join(source, "cv.db"), staging);
    // Opening applies the migrations a backup may lack; reading validates it.
    const staged = openCorpusStore(staging);
    try {
      staged.readComplete();
    } finally {
      staged.close();
    }
  }

  const previous = join(work, "avant-restauration.db");
  removeDatabase(previous);
  store.backupTo(previous);
  await store.restoreFrom(staging);
  removeDatabase(staging);
  // Images are named after their content and never deleted: copying back the missing
  // ones is enough. The backup's CV files are those of its CV, by their identifiers:
  // they replace what is on disk. A JSON export holds no files, they must still be there.
  const images = join(source, "uploads");
  if (existsSync(images)) {
    cpSync(images, uploads, { recursive: true, force: false });
  }
  const files = join(source, "cvs");
  if (existsSync(files)) {
    cpSync(files, cvs, { recursive: true });
  }
  return { corpus: store.readComplete(), previous };
}
