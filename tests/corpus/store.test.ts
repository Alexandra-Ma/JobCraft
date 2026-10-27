import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { type CorpusStore, openCorpusStore } from "@/corpus/store";
import { fixtureCorpus } from "../fixtures/corpus";
import { withPrivateMarkers } from "../fixtures/private";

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

  it("garde le privé dans le Corpus complet et l'écarte du Corpus public", () => {
    const store = open();
    store.seed(withPrivateMarkers(fixtureCorpus));

    const complete = store.readComplete();
    const publicOnly = store.readPublic();

    expect(complete.contact.phone).toBe("fuite-telephone");
    expect(complete.experiences.at(-1)).toMatchObject({
      id: "fuite-experience",
      visibility: "prive",
    });
    expect(complete.experiences[0]?.achievements).toEqual([
      { fr: "fuite réalisation" },
    ]);
    expect(publicOnly.contact).not.toHaveProperty("phone");
    expect(publicOnly.experiences.map((entry) => entry.id)).not.toContain(
      "fuite-experience",
    );
    expect(publicOnly.experiences[0]).not.toHaveProperty("achievements");
    expect(publicOnly.experiences[0]?.skills).not.toContain("fuite-competence");
    expect(publicOnly.skills[0]).not.toHaveProperty("aliases");
  });

  it("refuse un Projet public dont le cadre est une Expérience privée", () => {
    const store = open();
    const corpus = withPrivateMarkers(fixtureCorpus);

    expect(() =>
      store.seed({
        ...corpus,
        projects: corpus.projects.map((project) =>
          project.id === "fuite-projet"
            ? { ...project, visibility: "public" }
            : project,
        ),
      }),
    ).toThrow("a pour cadre l'Expérience privée fuite-experience");
  });

  it("enregistre un nouveau Profil, visible aussitôt dans le Corpus public", () => {
    const store = open();
    store.seed(fixtureCorpus);
    const { profile } = store.readComplete();

    store.saveSingle("profile", {
      ...profile,
      title: { fr: "Développeuse full-stack" },
    });

    expect(store.readPublic().profile.title).toEqual({
      fr: "Développeuse full-stack",
    });
  });

  it("refuse un Contact invalide et garde l'ancien", () => {
    const store = open();
    store.seed(fixtureCorpus);
    const { contact } = store.readComplete();

    expect(() =>
      store.saveSingle("contact", { ...contact, email: "pas-une-adresse" }),
    ).toThrow();
    expect(store.readComplete().contact.email).toBe(contact.email);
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
