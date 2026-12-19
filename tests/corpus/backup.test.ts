import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  backupRetention,
  createBackup,
  parisDay,
  restoreCorpus,
} from "@/corpus/backup";
import { openCandidatureStore } from "@/corpus/candidature-store";
import { openCoverTextStore } from "@/corpus/cover-text-store";
import { readCvFile, writeCvFile } from "@/corpus/cv-files";
import { openCvStore } from "@/corpus/cv-store";
import { dumpGenerator } from "@/corpus/generator-backup";
import { openSearchRunStore } from "@/corpus/search-run-store";
import { openSearchStore } from "@/corpus/search-store";
import { openSettingsStore } from "@/corpus/settings-store";
import { type CorpusStore, openCorpusStore } from "@/corpus/store";
import { generateCv } from "@/generator/generate";
import { demoProvider } from "@/generator/provider";
import { fixtureCorpus } from "../fixtures/corpus";
import { withPrivateMarkers } from "../fixtures/private";

let root: string;
let uploads: string;
let backups: string;
let cvs: string;
const opened: CorpusStore[] = [];
const open = (path: string) => {
  const store = openCorpusStore(path);
  opened.push(store);
  return store;
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "backup-"));
  uploads = join(root, "uploads");
  backups = join(root, "backups");
  cvs = join(root, "cvs");
  mkdirSync(uploads);
  writeFileSync(join(uploads, "photo.png"), "image");
});
afterEach(() => {
  for (const store of opened.splice(0)) store.close();
  rmSync(root, { recursive: true, force: true });
});

const seeded = () => {
  const store = open(join(root, "cv.db"));
  store.seed(withPrivateMarkers(fixtureCorpus));
  return store;
};

describe("parisDay", () => {
  it("names the day in Paris, not in UTC", () => {
    expect(parisDay(new Date("2026-10-27T23:30:00Z"))).toBe("2026-10-28");
    expect(parisDay(new Date("2026-10-27T12:00:00Z"))).toBe("2026-10-27");
  });
});

describe("createBackup", () => {
  it("copies the complete Corpus and the uploads into the day's folder", () => {
    const store = seeded();

    const { dir } = createBackup(store, {
      uploads,
      cvs,
      backups,
      date: new Date("2026-10-27T03:00:00Z"),
    });

    expect(dir).toBe(join(backups, "2026-10-27"));
    expect(readdirSync(join(dir, "uploads"))).toEqual(["photo.png"]);
    const copy = open(join(dir, "cv.db"));
    expect(copy.readComplete()).toEqual(store.readComplete());
    expect(JSON.stringify(copy.readComplete())).toMatch(/fuite/);
  });

  it(`keeps the ${backupRetention} most recent days and nothing else`, () => {
    const store = seeded();
    for (let day = 10; day <= 20; day++) {
      mkdirSync(join(backups, `2026-10-${day}`), { recursive: true });
    }
    mkdirSync(join(backups, "a-garder"));

    const { deleted } = createBackup(store, {
      uploads,
      cvs,
      backups,
      date: new Date("2026-10-27T03:00:00Z"),
    });

    expect(readdirSync(backups).sort()).toEqual([
      "2026-10-15",
      "2026-10-16",
      "2026-10-17",
      "2026-10-18",
      "2026-10-19",
      "2026-10-20",
      "2026-10-27",
      "a-garder",
    ]);
    expect(deleted).toHaveLength(5);
  });

  it("replaces an earlier backup of the same day", () => {
    const store = seeded();
    const date = new Date("2026-10-27T03:00:00Z");
    createBackup(store, { uploads, cvs, backups, date });
    writeFileSync(join(uploads, "logo.png"), "image");

    const { dir } = createBackup(store, { uploads, cvs, backups, date });

    expect(readdirSync(join(dir, "uploads")).sort()).toEqual([
      "logo.png",
      "photo.png",
    ]);
  });
});

describe("restoreCorpus", () => {
  const rename = (store: CorpusStore, name: string) =>
    store.saveSingle("profile", { ...store.readComplete().profile, name });

  it("brings back a backup while the site holds the database open, and keeps the previous one", async () => {
    const store = seeded();
    const { dir } = createBackup(store, {
      uploads,
      cvs,
      backups,
      date: new Date("2026-10-27T03:00:00Z"),
    });
    const site = open(join(root, "cv.db"));
    site.readComplete();
    rename(store, "Changé après la sauvegarde");
    rmSync(join(uploads, "photo.png"));

    const { corpus, previous } = await restoreCorpus(store, dir, {
      uploads,
      cvs,
      work: root,
    });

    expect(corpus.profile.name).toBe(fixtureCorpus.profile.name);
    expect(open(join(root, "cv.db")).readComplete().profile.name).toBe(
      fixtureCorpus.profile.name,
    );
    expect(readdirSync(uploads)).toEqual(["photo.png"]);
    expect(open(previous).readComplete().profile.name).toBe(
      "Changé après la sauvegarde",
    );
    expect(existsSync(join(root, "restauration.db"))).toBe(false);
  });

  it("brings back a JSON export, private elements included", async () => {
    const store = seeded();
    const exported = join(root, "corpus-2026-10-27.json");
    writeFileSync(exported, JSON.stringify(store.readComplete(), null, 2));
    rename(store, "Changé après l'export");

    const { corpus } = await restoreCorpus(store, exported, {
      uploads,
      cvs,
      work: root,
    });

    expect(corpus.profile.name).toBe(fixtureCorpus.profile.name);
    expect(corpus.experiences.at(-1)?.id).toBe("fuite-experience");
  });

  it("undoes a restore with the previous database", async () => {
    const store = seeded();
    const exported = join(root, "corpus.json");
    writeFileSync(exported, JSON.stringify(store.readComplete()));
    rename(store, "Avant la restauration");
    const { previous } = await restoreCorpus(store, exported, {
      uploads,
      cvs,
      work: root,
    });

    const { corpus } = await restoreCorpus(store, previous, {
      uploads,
      cvs,
      work: root,
    });

    expect(corpus.profile.name).toBe("Avant la restauration");
  });

  it("brings back an export from before the Skill categories, with today's five", async () => {
    const store = seeded();
    const exported = join(root, "corpus-ancien.json");
    // The fixtures have no `skillCategories`: the shape of an older export.
    expect("skillCategories" in fixtureCorpus).toBe(false);
    writeFileSync(exported, JSON.stringify(fixtureCorpus));

    const { corpus } = await restoreCorpus(store, exported, {
      uploads,
      cvs,
      work: root,
    });

    expect(corpus.skillCategories.map((category) => category.id)).toEqual([
      "frontend",
      "backend",
      "tooling",
      "language",
      "business",
    ]);
  });

  it("brings back a database from before the Skill categories, migrated", async () => {
    const store = seeded();
    // A database of the time: no category of its own (the fixtures, without markers).
    const source = open(join(root, "source.db"));
    source.seed(fixtureCorpus);
    const old = join(root, "ancienne.db");
    source.backupTo(old);
    const raw = new DatabaseSync(old);
    raw.exec("DROP TABLE skill_categories; PRAGMA user_version = 1;");
    raw.close();

    const { corpus } = await restoreCorpus(store, old, {
      uploads,
      cvs,
      work: root,
    });

    expect(corpus.skillCategories).toHaveLength(5);
    expect(corpus.skills.length).toBeGreaterThan(0);
  });

  it("changes nothing when the source is invalid", async () => {
    const store = seeded();
    const before = store.readComplete();
    const exported = join(root, "corpus.json");
    writeFileSync(exported, JSON.stringify({ ...before, profile: {} }));

    await expect(
      restoreCorpus(store, exported, { uploads, cvs, work: root }),
    ).rejects.toThrow();
    expect(store.readComplete()).toEqual(before);
  });
});

describe("the CV generator in the backups", () => {
  /**
   * A database holding one of each: a CV for an Annonce on a new Plateforme, frozen
   * with its files and sent with its Candidature; a copy of it; a CV for a Cible; a
   * CV importé.
   */
  const withCvs = async () => {
    const store = seeded();
    const generator = openCvStore(store.connection());
    const corpus = store.readComplete();
    const sent = await generateCv(
      corpus,
      {
        kind: "annonce",
        annonce: {
          text: "Développeuse React chez Acme.",
          url: "https://emplois.acme.example/react",
          plateforme: "Acme Emplois",
          extraction: "pasted",
          title: "Développeuse React",
          company: "Acme",
          keywords: ["React"],
          postedAt: "2026-10-20",
        },
      },
      demoProvider,
      generator,
    );
    writeCvFile(cvs, `${sent}.pdf`, Buffer.from("%PDF- envoyé"));
    writeCvFile(cvs, `${sent}.docx`, Buffer.from("PK envoyé"));
    generator.freeze(sent, { pdf: `${sent}.pdf`, docx: `${sent}.docx` });
    const annonceId = generator.get(sent)?.annonceId;
    if (annonceId === undefined) throw new Error("No Annonce for the CV.");
    // Its Précisions and its letter are written while it is to send, then it leaves.
    const candidatures = openCandidatureStore(store.connection());
    const created = candidatures.createForAnnonce({
      annonceId,
      cvId: sent,
      status: "a-envoyer",
    });
    if (!created.ok) throw new Error(created.refusal);
    candidatures.savePrecisions(created.id, "Écrire à Mme Durand.");
    const texts = openCoverTextStore(store.connection());
    texts.start(created.id, "letter");
    texts.finish(created.id, "letter", {
      text: "Madame, Monsieur,\n\nMa lettre.",
      report: {
        facts: [{ text: "Ma lettre.", facts: ["profile/summary"] }],
        removed: [],
      },
      model: "demo",
      inputTokens: 1,
      outputTokens: 2,
    });
    candidatures.setStatus(created.id, "envoyee", "2026-10-25");
    writeCvFile(cvs, `lettre-${created.id}.pdf`, Buffer.from("%PDF- lettre"));
    texts.setFile(created.id, "letter", `lettre-${created.id}.pdf`);
    openSettingsStore(store.connection()).save({
      relanceThreshold: 10,
      writingInstructions: "Jamais « dynamique ».",
      modelLetter1: "Madame, Monsieur,\n\nUne lettre à moi.",
    });
    const searches = openSearchStore(store.connection());
    const search = searches.create({
      name: "Développeur React",
      criteria: {
        keywords: "développeur react",
        location: { kind: "france" },
        contracts: [],
        workModes: ["remote"],
        maxAge: "day",
        excludedWords: [],
        excludedCompanies: [],
      },
      plateformeIds: [1],
      paused: false,
    });
    searches.link(annonceId, search);
    const runs = openSearchRunStore(store.connection());
    runs.record(
      {
        plateformeId: 1,
        externalId: "4483064991",
        url: "https://www.linkedin.com/jobs/view/4483064991",
        outcome: "imported",
        annonceId,
      },
      "2026-11-02T07:00:00.000Z",
    );
    searches.met(search, 1, "4483064991");
    runs.saveReading(
      1,
      "4483064991",
      { workModes: ["remote"], contracts: ["cdi"] },
      "2026-11-02T07:00:30.000Z",
    );
    const launch = runs.startLaunch(
      "job",
      new Date("2026-11-02T07:00:00.000Z"),
    );
    if (!launch.started) throw new Error("Aucune Recherche ne tourne.");
    runs.addRun({
      launchId: launch.launchId,
      startedAt: "2026-11-02T07:00:00.000Z",
      finishedAt: "2026-11-02T07:01:00.000Z",
      searchId: search,
      plateformeId: 1,
      seen: 1,
      created: 1,
      rejected: 0,
    });
    generator.duplicate(sent);
    const spare = await generateCv(
      corpus,
      { kind: "cible", cible: { title: "Développeuse", keywords: [] } },
      demoProvider,
      generator,
    );
    const imported = generator.importPdf("CV fait ailleurs");
    writeCvFile(cvs, imported.file, Buffer.from("%PDF- importé"));
    return { store, generator, sent, spare };
  };

  const exportOf = (store: CorpusStore) => ({
    ...store.readComplete(),
    generator: dumpGenerator(store.connection()),
  });

  it("copies the CV files into the day's folder", async () => {
    const { store, sent } = await withCvs();

    const { dir } = createBackup(store, {
      uploads,
      cvs,
      backups,
      date: new Date("2026-10-27T03:00:00Z"),
    });

    expect(readdirSync(join(dir, "cvs")).sort()).toEqual(
      readdirSync(cvs).sort(),
    );
    expect(readCvFile(join(dir, "cvs"), `${sent}.pdf`).toString()).toBe(
      "%PDF- envoyé",
    );
  });

  it("brings back the CV and their files from a backup", async () => {
    const { store, generator, sent, spare } = await withCvs();
    const before = dumpGenerator(store.connection());
    const { dir } = createBackup(store, {
      uploads,
      cvs,
      backups,
      date: new Date("2026-10-27T03:00:00Z"),
    });
    // The CV sent cannot go: its Candidature keeps it.
    generator.remove(spare);
    rmSync(join(cvs, `${sent}.pdf`));

    await restoreCorpus(store, dir, { uploads, cvs, work: root });

    expect(dumpGenerator(store.connection())).toEqual(before);
    expect(readCvFile(cvs, `${sent}.pdf`).toString()).toBe("%PDF- envoyé");
  });

  it("exports Plateformes, Annonces, Cibles, CV, Candidatures and Journal, and brings them back", async () => {
    const { store, generator, spare } = await withCvs();
    const exported = exportOf(store);
    const list = generator.list();
    expect(list).toHaveLength(4);
    expect(exported.generator.annonces).toHaveLength(1);
    expect(exported.generator.cibles).toHaveLength(1);
    expect(exported.generator.candidatures).toHaveLength(1);
    expect(exported.generator.journal.map((event) => event.type)).toEqual(
      expect.arrayContaining(["frozen", "duplicated", "imported", "status"]),
    );
    const file = join(root, "corpus-2026-10-27.json");
    writeFileSync(file, JSON.stringify(exported, null, 2));
    // The CV sent cannot go: its Candidature keeps it.
    generator.remove(spare);

    await restoreCorpus(store, file, { uploads, cvs, work: root });

    expect(exportOf(store)).toEqual(exported);
    expect(openCvStore(store.connection()).list()).toEqual(list);
  });

  it("brings back an export from before the Annonces had a status, to be dealt with", async () => {
    const { store } = await withCvs();
    const exported = exportOf(store);
    const file = join(root, "corpus-sans-statut.json");
    writeFileSync(
      file,
      JSON.stringify({
        ...exported,
        generator: {
          ...exported.generator,
          annonces: exported.generator.annonces.map(
            ({ status: _, status_at: __, archived: ___, ...annonce }) =>
              annonce,
          ),
        },
      }),
    );

    await restoreCorpus(store, file, { uploads, cvs, work: root });

    const [annonce] = dumpGenerator(store.connection()).annonces;
    expect(annonce?.status).toBe("a-traiter");
    expect(annonce?.status_at).toBe(annonce?.created_at);
    // Nor whether its text was archived: it was, before the CSV import.
    expect(annonce?.archived).toBe(1);
  });

  it("brings back the Réglages; an export from before them, with their defaults", async () => {
    const { store } = await withCvs();
    const exported = exportOf(store);
    const file = join(root, "corpus-reglages.json");
    writeFileSync(file, JSON.stringify(exported));
    openSettingsStore(store.connection()).save({ relanceThreshold: 3 });

    await restoreCorpus(store, file, { uploads, cvs, work: root });
    // The Consignes de rédaction and the Lettres modèles come back with the threshold.
    expect(openSettingsStore(store.connection()).read()).toEqual({
      relanceThreshold: 10,
      writingInstructions: "Jamais « dynamique ».",
      modelLetter1: "Madame, Monsieur,\n\nUne lettre à moi.",
      modelLetter2: "",
    });

    const { reglages: _, ...older } = exported.generator;
    writeFileSync(file, JSON.stringify({ ...exported, generator: older }));
    await restoreCorpus(store, file, { uploads, cvs, work: root });
    expect(openSettingsStore(store.connection()).read()).toEqual({
      relanceThreshold: 7,
      writingInstructions: "",
      modelLetter1: "",
      modelLetter2: "",
    });
  });

  it("exports the letters, the messages and the Précisions, and brings them back", async () => {
    const { store } = await withCvs();
    const exported = exportOf(store);
    const [candidature] = exported.generator.candidatures;
    expect(candidature?.precisions).toBe("Écrire à Mme Durand.");
    expect(exported.generator.candidature_texts).toMatchObject([
      {
        candidature_id: candidature?.id,
        kind: "letter",
        text: "Madame, Monsieur,\n\nMa lettre.",
        generation: "done",
        report: { facts: [{ facts: ["profile/summary"] }] },
        file: `lettre-${candidature?.id}.pdf`,
      },
    ]);
    const texts = openCoverTextStore(store.connection());
    const before = texts.get(candidature?.id ?? 0, "letter");
    const file = join(root, "corpus-2026-12-19.json");
    writeFileSync(file, JSON.stringify(exported));
    store
      .connection()
      .exec(
        "DELETE FROM candidature_texts; UPDATE candidatures SET precisions = ''",
      );

    await restoreCorpus(store, file, { uploads, cvs, work: root });

    expect(
      openCoverTextStore(store.connection()).get(
        candidature?.id ?? 0,
        "letter",
      ),
    ).toEqual(before);
    expect(
      openCandidatureStore(store.connection()).get(candidature?.id ?? 0)
        ?.precisions,
    ).toBe("Écrire à Mme Durand.");
  });

  it("brings back an export from before the letters: no text, empty Précisions", async () => {
    const { store } = await withCvs();
    const exported = exportOf(store);
    const { candidature_texts: _, ...older } = exported.generator;
    const file = join(root, "corpus-ancien.json");
    writeFileSync(
      file,
      JSON.stringify({
        ...exported,
        generator: {
          ...older,
          candidatures: older.candidatures.map(
            ({ precisions: _precisions, ...candidature }) => candidature,
          ),
        },
      }),
    );

    await restoreCorpus(store, file, { uploads, cvs, work: root });

    const db = store.connection();
    expect(openCoverTextStore(db).states()).toEqual([]);
    expect(
      openCandidatureStore(db)
        .list()
        .map((candidature) => candidature.precisions),
    ).toEqual([""]);
  });

  it("keeps the PDF of a letter sent with the files of the CV, in a backup", async () => {
    const { store } = await withCvs();
    const [text] = dumpGenerator(store.connection()).candidature_texts;
    const { dir } = createBackup(store, {
      uploads,
      cvs,
      backups,
      date: new Date("2026-12-19T10:00:00Z"),
    });
    rmSync(cvs, { recursive: true, force: true });

    await restoreCorpus(store, dir, { uploads, cvs, work: root });

    expect(readCvFile(cvs, text?.file ?? "").toString()).toBe("%PDF- lettre");
  });

  it("brings back an export from before the generator without any CV", async () => {
    const { store } = await withCvs();
    const file = join(root, "corpus-ancien.json");
    writeFileSync(file, JSON.stringify(store.readComplete()));

    await restoreCorpus(store, file, { uploads, cvs, work: root });

    const generator = dumpGenerator(store.connection());
    expect(generator.cvs).toEqual([]);
    expect(
      generator.plateformes.map((plateforme) => plateforme.name),
    ).toContain("LinkedIn");
  });

  it("changes nothing when the generator's part is invalid", async () => {
    const { store } = await withCvs();
    const before = exportOf(store);
    const file = join(root, "corpus.json");
    writeFileSync(
      file,
      JSON.stringify({
        ...before,
        generator: { ...before.generator, cvs: [{ id: 1 }] },
      }),
    );

    await expect(
      restoreCorpus(store, file, { uploads, cvs, work: root }),
    ).rejects.toThrow();
    expect(exportOf(store)).toEqual(before);
  });

  it("exports every column of the generator's tables", async () => {
    const { store } = await withCvs();
    const db = store.connection();

    for (const [table, rows] of Object.entries(dumpGenerator(db))) {
      const columns = db
        .prepare(`PRAGMA table_info(${table})`)
        .all()
        .map((column) => column.name);
      expect(Object.keys(rows[0] ?? {}).sort(), table).toEqual(columns.sort());
    }
  });
});
