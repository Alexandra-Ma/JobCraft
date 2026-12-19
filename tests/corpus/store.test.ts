import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { defaultSkillCategories } from "@/corpus/schema";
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

describe("Catégories de Compétences", () => {
  it("la migration donne les cinq Catégories actuelles à une base existante, sans toucher aux Compétences", () => {
    const dir = mkdtempSync(join(tmpdir(), "corpus-categories-"));
    try {
      const path = join(dir, "cv.db");
      const first = openCorpusStore(path);
      first.seed(fixtureCorpus);
      const skills = first.readComplete().skills;
      first.close();
      // The database as it was before migration 2.
      const raw = new DatabaseSync(path);
      raw.exec("DROP TABLE skill_categories; PRAGMA user_version = 1;");
      raw.close();

      const store = open(path);
      const corpus = store.readComplete();

      expect(corpus.skillCategories).toEqual(defaultSkillCategories());
      expect(corpus.skills).toEqual(skills);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejoue sans dommage la migration 2 si une ancienne version a remis la base en version 1", () => {
    const dir = mkdtempSync(join(tmpdir(), "corpus-replay-"));
    try {
      const path = join(dir, "cv.db");
      const first = openCorpusStore(path);
      first.seed(fixtureCorpus);
      first.saveCollection("skillCategories", [
        ...first.readComplete().skillCategories,
        { id: "design", label: { fr: "Design" }, nature: "skills" },
      ]);
      first.close();
      const raw = new DatabaseSync(path);
      raw.exec("PRAGMA user_version = 1;");
      raw.close();

      const ids = open(path)
        .readComplete()
        .skillCategories.map((category) => category.id);

      expect(ids.at(-1)).toBe("design");
      expect(ids).toHaveLength(6);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("refuse une base plus récente que le code", () => {
    const dir = mkdtempSync(join(tmpdir(), "corpus-future-"));
    try {
      const path = join(dir, "cv.db");
      open(path).seed(fixtureCorpus);
      const raw = new DatabaseSync(path);
      raw.exec("PRAGMA user_version = 99;");
      raw.close();

      expect(() => openCorpusStore(path)).toThrow("plus récente que ce code");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("opens an up-to-date database while another process is writing to it", () => {
    const dir = mkdtempSync(join(tmpdir(), "corpus-busy-"));
    try {
      const path = join(dir, "cv.db");
      open(path).seed(fixtureCorpus);
      const writer = new DatabaseSync(path);
      writer.exec("BEGIN IMMEDIATE");
      try {
        // Each worker of the Next build opens the database: none may wait for the lock.
        const corpus = open(path).readPublic();

        expect(corpus.profile.name).toBe(fixtureCorpus.profile.name);
      } finally {
        writer.exec("ROLLBACK");
        writer.close();
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("une base neuve reçoit les Catégories du Corpus chargé", () => {
    const store = open();
    store.seed({
      ...fixtureCorpus,
      skillCategories: [
        ...defaultSkillCategories(),
        { id: "design", label: { fr: "Design" }, nature: "skills" },
      ],
    });

    expect(store.readComplete().skillCategories.at(-1)?.id).toBe("design");
  });

  it("refuse une Compétence dans une Catégorie inconnue", () => {
    const store = open();
    store.seed(fixtureCorpus);
    const { skills } = store.readComplete();

    expect(() =>
      store.saveCollection("skills", [
        ...skills,
        {
          id: "figma",
          label: { fr: "Figma" },
          category: "design",
          visibility: "public",
        },
      ]),
    ).toThrow("Catégorie de Compétences inconnue : design");
  });

  it("réserve l'identifiant « categories » aux Catégories du Backoffice", () => {
    const store = open();
    store.seed(fixtureCorpus);
    const { skills } = store.readComplete();

    expect(() =>
      store.saveCollection("skills", [
        ...skills,
        {
          id: "categories",
          label: { fr: "Catégories" },
          category: "tooling",
          visibility: "public",
        },
      ]),
    ).toThrow("l'identifiant « categories » est réservé");
  });

  it("enregistre une nouvelle Catégorie et la relit dans l'ordre", () => {
    const store = open();
    store.seed(fixtureCorpus);
    const { skillCategories } = store.readComplete();

    store.saveCollection("skillCategories", [
      { id: "design", label: { fr: "Design" }, nature: "skills" },
      ...skillCategories,
    ]);

    expect(
      store.readComplete().skillCategories.map((category) => category.id),
    ).toEqual(["design", ...skillCategories.map((category) => category.id)]);
  });
});
