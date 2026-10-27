import { cacheLife, cacheTag } from "next/cache";
import type { PublicCorpus } from "./schema";
import { readPublicCorpus } from "./store";

/** L'étiquette du Corpus dans le cache de Next : une écriture du Backoffice l'invalide (`updateTag`). */
export const corpusCacheTag = "corpus";

/**
 * Le Corpus public pour les pages prérendues (accueil, mentions légales) : lu au build,
 * puis gardé en cache jusqu'à ce qu'une écriture invalide `corpusCacheTag`.
 */
export async function getPublicCorpus(): Promise<PublicCorpus> {
  "use cache";
  cacheLife("max");
  cacheTag(corpusCacheTag);
  return readPublicCorpus();
}
