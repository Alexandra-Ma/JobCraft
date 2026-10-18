import { experiences } from "./data/experiences";
import { profile } from "./data/profile";
import { skills } from "./data/skills";
import { type Corpus, type CorpusInput, corpusSchema } from "./schema";

export const rawCorpus: CorpusInput = { profile, skills, experiences };

/** Le Corpus validé : une donnée invalide fait échouer le build et les tests. */
export const corpus: Corpus = corpusSchema.parse(rawCorpus);
