import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { type CorpusStore, openCorpusStore } from "@/corpus/store";
import { fixtureCorpus } from "../fixtures/corpus";

const opened: CorpusStore[] = [];
const open = (path = ":memory:") => {
  const store = openCorpusStore(path);
  opened.push(store);
  return store;
};

afterEach(() => {
  for (const store of opened.splice(0)) store.close();
});

describe("corpus-store", () => {
  it("relit le Corpus chargé par le seed, dans l'ordre", () => {
    const store = open();
    store.seed(fixtureCorpus);

    const corpus = store.readPublic();

    expect(corpus.profile.name).toBe(fixtureCorpus.profile.name);
    expect(corpus.projects.map((project) => project.id)).toEqual(
      fixtureCorpus.projects.map((project) => project.id),
    );
    expect(corpus.skills).toHaveLength(fixtureCorpus.skills.length);
  });

  it("dit comment remplir une base vide", () => {
    const store = open();

    expect(store.isEmpty()).toBe(true);
    expect(() => store.readPublic()).toThrow("pnpm seed");
  });

  it("refuse d'écraser une base qui contient déjà un Corpus", () => {
    const store = open();
    store.seed(fixtureCorpus);

    expect(() => store.seed(fixtureCorpus)).toThrow("contient déjà un Corpus");
  });

  it("n'écrit rien quand le Corpus est invalide", () => {
    const store = open();
    const [first, ...rest] = fixtureCorpus.experiences;
    if (!first) throw new Error("Corpus sans Expérience");

    expect(() =>
      store.seed({
        ...fixtureCorpus,
        experiences: [{ ...first, skills: ["cobol"] }, ...rest],
      }),
    ).toThrow("Compétence inconnue : cobol");
    expect(store.isEmpty()).toBe(true);
  });

  it("garde le Corpus d'une ouverture à l'autre", () => {
    const dir = mkdtempSync(join(tmpdir(), "corpus-store-"));
    try {
      const path = join(dir, "data", "cv.db");
      const first = open(path);
      first.seed(fixtureCorpus);
      first.close();
      opened.pop();

      const corpus = open(path).readPublic();

      expect(corpus.contact.email).toBe(fixtureCorpus.contact.email);
    } finally {
      for (const store of opened.splice(0)) store.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
