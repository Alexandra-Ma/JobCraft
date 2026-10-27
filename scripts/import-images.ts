// Migration ponctuelle d'une base déjà remplie (la production, semée avant le ticket 08) :
// copie dans le dossier d'uploads les images encore servies depuis `public/images` et
// réécrit leurs chemins. Sans effet si toutes les images sont déjà téléversées.
import "./load-env.ts";
import { importPublicImages, uploadsDir } from "../src/corpus/images.ts";
import { collections, openCorpusStore } from "../src/corpus/store.ts";

const path = process.env.DATABASE_PATH;
if (!path) {
  console.error("DATABASE_PATH n'est pas défini.");
  process.exit(1);
}

const store = openCorpusStore(path);
try {
  const before = store.readComplete();
  const after = importPublicImages(before, "public", uploadsDir());
  store.saveSingle("profile", after.profile);
  store.saveSingle("contact", after.contact);
  for (const collection of collections) {
    store.saveCollection(collection, after[collection]);
  }
  const moved = JSON.stringify(before).match(/"\/images\//g)?.length ?? 0;
  console.log(`${moved} image(s) copiée(s) dans ${uploadsDir()}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  store.close();
}
