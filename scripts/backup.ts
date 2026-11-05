// Daily backup, run by the site's scheduler from 3 a.m. (ADR 0012): copies the database, the uploads
// and the CV files into `backups/YYYY-MM-DD/` next to the database and keeps the last 7 days.
import "./load-env.ts";
import { backupsDir, createBackup } from "../src/corpus/backup.ts";
import { cvsDir } from "../src/corpus/cv-files.ts";
import { uploadsDir } from "../src/corpus/images.ts";
import { openCorpusStore } from "../src/corpus/store.ts";

const path = process.env.DATABASE_PATH;
if (!path) {
  console.error("DATABASE_PATH n'est pas défini.");
  process.exit(1);
}

const store = openCorpusStore(path);
try {
  const { dir, deleted } = createBackup(store, {
    uploads: uploadsDir(),
    cvs: cvsDir(),
    backups: backupsDir(),
    date: new Date(),
  });
  console.log(`Sauvegarde écrite dans ${dir}.`);
  if (deleted.length > 0) {
    console.log(`Sauvegarde(s) supprimée(s) : ${deleted.join(", ")}.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  store.close();
}
