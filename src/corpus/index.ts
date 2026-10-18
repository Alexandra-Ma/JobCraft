import { profile } from "./data/profile";
import { type Corpus, type CorpusInput, corpusSchema } from "./schema";

export const rawCorpus: CorpusInput = { profile };

/** Le Corpus validé : une donnée invalide fait échouer le build et les tests. */
export const corpus: Corpus = corpusSchema.parse(rawCorpus);
