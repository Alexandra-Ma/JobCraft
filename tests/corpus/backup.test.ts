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
import { type CorpusStore, openCorpusStore } from "@/corpus/store";
import { fixtureCorpus } from "../fixtures/corpus";
import { withPrivateMarkers } from "../fixtures/private";

let root: string;
let uploads: string;
let backups: string;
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
    createBackup(store, { uploads, backups, date });
    writeFileSync(join(uploads, "logo.png"), "image");

    const { dir } = createBackup(store, { uploads, backups, date });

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
      backups,
      date: new Date("2026-10-27T03:00:00Z"),
    });
    const site = open(join(root, "cv.db"));
    site.readComplete();
    rename(store, "Changé après la sauvegarde");
    rmSync(join(uploads, "photo.png"));

    const { corpus, previous } = await restoreCorpus(store, dir, {
      uploads,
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
      work: root,
    });

    const { corpus } = await restoreCorpus(store, previous, {
      uploads,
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
      restoreCorpus(store, exported, { uploads, work: root }),
    ).rejects.toThrow();
    expect(store.readComplete()).toEqual(before);
  });
});
