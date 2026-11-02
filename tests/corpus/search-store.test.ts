import { afterEach, describe, expect, it } from "vitest";
import { openAnnonceStore } from "@/corpus/annonce-store";
import { openSearchStore, type SearchInput } from "@/corpus/search-store";
import { type CorpusStore, openCorpusStore } from "@/corpus/store";

const opened: CorpusStore[] = [];
afterEach(() => {
  for (const store of opened.splice(0)) store.close();
});

/** A database of its own for each test. */
const fresh = () => {
  const corpus = openCorpusStore(":memory:");
  opened.push(corpus);
  const annonces = openAnnonceStore(corpus.connection());
  const linkedin = annonces
    .plateformes()
    .find((plateforme) => plateforme.name === "LinkedIn");
  if (!linkedin) throw new Error("LinkedIn est une Plateforme de départ.");
  return {
    searches: openSearchStore(corpus.connection()),
    annonces,
    linkedin,
  };
};

const input = (fields: Partial<SearchInput> = {}): SearchInput => ({
  name: "Développeur web",
  criteria: {
    keywords: "développeur web",
    location: {
      kind: "commune",
      name: "Perpignan",
      insee: "66136",
      departement: "66",
    },
    radiusKm: 25,
    contracts: ["cdi"],
    workModes: [],
    maxAge: "day",
    excludedWords: ["senior"],
    excludedCompanies: [],
  },
  plateformeIds: [],
  paused: false,
  ...fields,
});

describe("les Recherches", () => {
  it("garde les critères et les Plateformes d'une Recherche", () => {
    const { searches, linkedin } = fresh();

    const id = searches.create(input({ plateformeIds: [linkedin.id] }));

    expect(searches.get(id)).toMatchObject({
      name: "Développeur web",
      criteria: { keywords: "développeur web", radiusKm: 25 },
      plateformes: [{ id: linkedin.id, name: "LinkedIn" }],
      paused: false,
      annonceCount: 0,
    });
  });

  it("se modifie et se met en pause", () => {
    const { searches, linkedin } = fresh();
    const id = searches.create(input({ plateformeIds: [linkedin.id] }));

    searches.update(
      id,
      input({ name: "Dev React", plateformeIds: [], paused: true }),
    );

    expect(searches.get(id)).toMatchObject({
      name: "Dev React",
      plateformes: [],
      paused: true,
    });
  });

  it("disparaît pour de bon quand aucune Annonce n'en vient", () => {
    const { searches, linkedin } = fresh();
    const id = searches.create(input({ plateformeIds: [linkedin.id] }));

    expect(searches.remove(id)).toBe("deleted");
    expect(searches.get(id)).toBeUndefined();
    expect(searches.archived()).toEqual([]);
  });

  it("est archivée quand des Annonces en viennent, et compte toujours", () => {
    const { searches, annonces } = fresh();
    const id = searches.create(input());
    const annonce = annonces.insert({
      text: "Développeur web chez Acme.",
      extraction: "page-text",
      title: "Développeur web",
      keywords: [],
    });
    searches.link(annonce, id);
    searches.link(annonce, id);

    expect(searches.remove(id)).toBe("archived");
    expect(searches.list()).toEqual([]);
    expect(searches.get(id)).toBeUndefined();
    expect(searches.archived()).toMatchObject([{ id, annonceCount: 1 }]);
    expect(searches.update(id, input())).toBe(false);
  });

  it("oublie une Annonce supprimée", () => {
    const { searches, annonces } = fresh();
    const id = searches.create(input());
    const annonce = annonces.insert({
      text: "Développeur web chez Acme.",
      extraction: "page-text",
      title: "Développeur web",
      keywords: [],
    });
    searches.link(annonce, id);

    expect(annonces.remove(annonce)).toBe(true);
    expect(searches.remove(id)).toBe("deleted");
  });

  it("refuse des critères invalides", () => {
    const { searches } = fresh();

    expect(() =>
      searches.create(
        input({ criteria: { ...input().criteria, keywords: " " } }),
      ),
    ).toThrow();
    expect(searches.list()).toEqual([]);
  });
});
