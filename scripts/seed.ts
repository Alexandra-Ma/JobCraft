// Charge le Corpus des fixtures dans la base vide désignée par DATABASE_PATH, et copie ses
// images dans le dossier d'uploads. Le Corpus se modifie ensuite dans le Backoffice.
import "./load-env.ts";
import { importPublicImages, uploadsDir } from "../src/corpus/images.ts";
import { openCorpusStore } from "../src/corpus/store.ts";
import { fixtureCorpus } from "../tests/fixtures/corpus/index.ts";

const path = process.env.DATABASE_PATH;
if (!path) {
  console.error("DATABASE_PATH n'est pas défini.");
  process.exit(1);
}

const store = openCorpusStore(path);
try {
  if (!store.isEmpty())
    throw new Error(`La base ${path} contient déjà un Corpus.`);
  store.seed(importPublicImages(fixtureCorpus, "public", uploadsDir()));
  console.log(`Corpus chargé dans ${path}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  store.close();
}
