import { corpusStore } from "@/corpus/store";
import { fixtureCorpus } from "./fixtures/corpus";

// Chaque fichier de test a sa base en mémoire, chargée depuis les fixtures : jamais la vraie base.
process.env.DATABASE_PATH = ":memory:";
corpusStore().seed(fixtureCorpus);
