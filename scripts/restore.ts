// Replaces the Corpus and the CV generator's data with a backup folder
// (`pnpm restore <backups>/2026-10-27`) or a JSON export from the Backoffice (`pnpm restore corpus-2026-10-27.json`). The previous database
// is kept in `avant-restauration.db` next to it: restoring that file undoes the restore.
// Rebuild the site afterwards.
import { dirname } from "node:path";
import "./load-env.ts";
import { restoreCorpus } from "../src/corpus/backup.ts";
import { cvsDir } from "../src/corpus/cv-files.ts";
import { dumpGenerator } from "../src/corpus/generator-backup.ts";
import { uploadsDir } from "../src/corpus/images.ts";
import { openCorpusStore } from "../src/corpus/store.ts";

const path = process.env.DATABASE_PATH;
const source = process.argv[2];
if (!path || !source) {
  console.error(
    "Usage : DATABASE_PATH défini, puis `pnpm restore <dossier de sauvegarde | export.json | base.db>`.",
  );
  process.exit(1);
}

const store = openCorpusStore(path);
try {
  const { corpus, previous } = await restoreCorpus(store, source, {
    uploads: uploadsDir(),
    cvs: cvsDir(),
    work: dirname(path),
  });
  console.log(
    `Corpus restauré depuis ${source} : ${corpus.experiences.length} expériences, ${corpus.projects.length} projets, ${dumpGenerator(store.connection()).cvs.length} CV.`,
  );
  console.log(`L'ancienne base est gardée dans ${previous}.`);
  console.log("Reste à cliquer « reconstruire » dans le Manager.");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  store.close();
}
