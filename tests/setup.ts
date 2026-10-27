import { corpusStore } from "@/corpus/store";
import { fixtureCorpus } from "./fixtures/corpus";
import { withPrivateMarkers } from "./fixtures/private";

// Chaque fichier de test a sa base en mémoire, chargée depuis les fixtures : jamais la vraie base.
// Les fixtures y gagnent des éléments privés, que tous les tests de l'API côtoient sans les voir.
process.env.DATABASE_PATH = ":memory:";
corpusStore().seed(withPrivateMarkers(fixtureCorpus));
