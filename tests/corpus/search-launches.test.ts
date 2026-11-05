import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { openAnnonceStore } from "@/corpus/annonce-store";
import { dumpGenerator, loadGenerator } from "@/corpus/generator-backup";
import { openSearchRunStore } from "@/corpus/search-run-store";
import { openSearchStore } from "@/corpus/search-store";
import { type CorpusStore, openCorpusStore } from "@/corpus/store";
import type { Connecteur } from "@/search/connectors/types";
import { launchSearch, runSearches } from "@/search/run";

const opened: CorpusStore[] = [];
afterEach(() => {
  for (const store of opened.splice(0)) store.close();
});

const at = (instant: string) => new Date(instant);

/** A database of its own, with one Profil de recherche on LinkedIn. */
function fresh() {
  const corpus = openCorpusStore(":memory:");
  opened.push(corpus);
  const db = corpus.connection();
  const linkedin = openAnnonceStore(db)
    .plateformes()
    .find((plateforme) => plateforme.name === "LinkedIn");
  if (!linkedin) throw new Error("LinkedIn est une Plateforme de départ.");
  const searchId = openSearchStore(db).create({
    name: "Développeur web",
    criteria: {
      keywords: "développeur web",
      location: { kind: "france" },
      contracts: [],
      workModes: [],
      maxAge: "day",
      excludedWords: [],
      excludedCompanies: [],
    },
    plateformeIds: [linkedin.id],
    paused: false,
  });
  return { db, runs: openSearchRunStore(db), searchId, linkedin };
}

/** A LinkedIn that lists nothing, or that `fails` with this error. */
const linkedinThat = (fails?: string): Connecteur => ({
  plateforme: "LinkedIn",
  maxPages: 1,
  detailRequest: true,
  async list() {
    if (fails) throw new Error(fails);
    return { ok: true, cards: [] };
  },
  async detail() {
    return { ok: false, kind: "failed", reason: "jamais demandé" };
  },
});

const pause = async () => {};

describe("une seule Recherche à la fois (ADR 0011)", () => {
  it("refuse une seconde Recherche tant que la première tourne, et dit depuis quand", () => {
    const { runs } = fresh();
    const first = runs.startLaunch("manual", at("2026-11-05T09:00:00.000Z"));

    expect(first.started).toBe(true);
    expect(runs.startLaunch("job", at("2026-11-05T09:10:00.000Z"))).toEqual({
      started: false,
      since: "2026-11-05T09:00:00.000Z",
    });
    expect(runs.runningSince(at("2026-11-05T09:10:00.000Z"))).toBe(
      "2026-11-05T09:00:00.000Z",
    );
  });

  it("une Recherche finie libère le verrou", () => {
    const { runs } = fresh();
    const first = runs.startLaunch("manual", at("2026-11-05T09:00:00.000Z"));
    if (!first.started) throw new Error("La première Recherche démarre.");
    runs.finishLaunch(first.launchId, at("2026-11-05T09:03:00.000Z"));

    expect(
      runs.startLaunch("job", at("2026-11-05T09:04:00.000Z")).started,
    ).toBe(true);
  });

  it("une Recherche sans fin depuis 30 min est interrompue, et ne bloque plus", () => {
    const { runs } = fresh();
    runs.startLaunch("manual", at("2026-11-05T09:00:00.000Z"));
    const later = at("2026-11-05T09:30:00.000Z");

    expect(runs.journal(later).map((launch) => launch.state)).toEqual([
      "interrupted",
    ]);
    expect(runs.runningSince(later)).toBeUndefined();
    expect(runs.startLaunch("job", later).started).toBe(true);
  });

  it("le script attend son tour : rien n'est cherché pendant qu'une Recherche tourne", async () => {
    const { db, runs } = fresh();
    runs.startLaunch("manual", at("2026-11-05T09:00:00.000Z"));

    const outcome = await launchSearch({
      db,
      connecteurs: [linkedinThat()],
      reader: { unavailable: "Pas de LLM dans ce test." },
      now: () => at("2026-11-05T09:05:00.000Z"),
      pause,
      trigger: "job",
    });

    expect(outcome).toEqual({
      started: false,
      since: "2026-11-05T09:00:00.000Z",
    });
    expect(runs.runs()).toEqual([]);
  });
});

describe("le Journal des recherches", () => {
  it("une Recherche terminée : son type, ses Plateformes, ses Annonces créées", async () => {
    const { db, runs } = fresh();

    await launchSearch({
      db,
      connecteurs: [linkedinThat()],
      reader: { unavailable: "Pas de LLM dans ce test." },
      now: () => at("2026-11-05T07:00:00.000Z"),
      pause,
      trigger: "job",
    });

    expect(runs.journal(at("2026-11-05T08:00:00.000Z"))).toEqual([
      {
        id: expect.any(Number),
        startedAt: "2026-11-05T07:00:00.000Z",
        trigger: "job",
        state: "done",
        plateformes: ["LinkedIn"],
        created: 0,
        errors: [],
      },
    ]);
  });

  it("en échec quand une Plateforme a refusé, avec son erreur", () => {
    const { runs, searchId, linkedin } = fresh();
    const start = runs.startLaunch("manual", at("2026-11-05T09:00:00.000Z"));
    if (!start.started) throw new Error("La Recherche démarre.");
    runs.addRun({
      launchId: start.launchId,
      startedAt: "2026-11-05T09:00:00.000Z",
      finishedAt: "2026-11-05T09:01:00.000Z",
      searchId,
      plateformeId: linkedin.id,
      seen: 0,
      created: 0,
      rejected: 0,
      error: "LinkedIn refuse les requêtes (429).",
    });
    runs.finishLaunch(start.launchId, at("2026-11-05T09:01:00.000Z"));

    const [entry] = runs.journal(at("2026-11-05T10:00:00.000Z"));
    expect(entry?.state).toBe("failed");
    expect(entry?.errors).toEqual([
      { plateforme: "LinkedIn", error: "LinkedIn refuse les requêtes (429)." },
    ]);
  });

  it("une Recherche qui lève une erreur est quand même finie", async () => {
    const { db, runs } = fresh();
    const start = runs.startLaunch("manual", at("2026-11-05T09:00:00.000Z"));
    if (!start.started) throw new Error("La Recherche démarre.");

    await expect(
      runSearches({
        db,
        launchId: start.launchId,
        connecteurs: [linkedinThat("réseau coupé")],
        reader: { unavailable: "Pas de LLM dans ce test." },
        now: () => at("2026-11-05T09:01:00.000Z"),
        pause,
      }),
    ).rejects.toThrow("réseau coupé");

    expect(runs.runningSince(at("2026-11-05T09:02:00.000Z"))).toBeUndefined();
    expect(
      runs.journal(at("2026-11-05T09:02:00.000Z")).map((one) => one.state),
    ).toEqual(["done"]);
  });

  it("la plus récente d'abord", () => {
    const { runs } = fresh();
    for (const instant of [
      "2026-11-03T07:00:00.000Z",
      "2026-11-04T07:00:00.000Z",
    ]) {
      const start = runs.startLaunch("job", at(instant));
      if (start.started) runs.finishLaunch(start.launchId, at(instant));
    }

    expect(
      runs.journal(at("2026-11-05T07:00:00.000Z")).map((one) => one.startedAt),
    ).toEqual(["2026-11-04T07:00:00.000Z", "2026-11-03T07:00:00.000Z"]);
  });
});

/** The runs of a database from before the Recherches were recorded. */
const oldRuns = [
  // The 2nd of November in Paris: 8 a.m., then a test at 3 p.m.
  ["2026-11-02T07:00:00.000Z", "2026-11-02T07:02:00.000Z"],
  ["2026-11-02T14:00:00.000Z", "2026-11-02T14:05:00.000Z"],
  // The 3rd of November.
  ["2026-11-03T07:00:00.000Z", "2026-11-03T07:01:00.000Z"],
] as const;

describe("les exécutions d'avant les Recherches", () => {
  it("la migration en fait une Recherche « job » par jour à Paris", () => {
    const dir = mkdtempSync(join(tmpdir(), "recherches-"));
    try {
      const path = join(dir, "cv.db");
      const first = openCorpusStore(path);
      openSearchStore(first.connection()).create({
        name: "Développeur web",
        criteria: {
          keywords: "développeur web",
          location: { kind: "france" },
          contracts: [],
          workModes: [],
          maxAge: "day",
          excludedWords: [],
          excludedCompanies: [],
        },
        plateformeIds: [1],
        paused: false,
      });
      first.close();
      // As before the manual search: runs without their Recherche.
      const raw = new DatabaseSync(path);
      raw.exec(`
        DROP TABLE search_launches;
        DROP TABLE search_runs;
        CREATE TABLE search_runs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          started_at TEXT NOT NULL,
          finished_at TEXT NOT NULL,
          search_id INTEGER NOT NULL REFERENCES searches (id),
          plateforme_id INTEGER NOT NULL REFERENCES plateformes (id),
          seen INTEGER NOT NULL,
          created INTEGER NOT NULL,
          rejected INTEGER NOT NULL,
          error TEXT
        );
        PRAGMA user_version = 15;
      `);
      for (const [startedAt, finishedAt] of oldRuns) {
        raw
          .prepare(
            "INSERT INTO search_runs (started_at, finished_at, search_id, plateforme_id, seen, created, rejected) VALUES (?, ?, 1, 1, 1, 1, 0)",
          )
          .run(startedAt, finishedAt);
      }
      raw.close();

      const reopened = openCorpusStore(path);
      opened.push(reopened);
      const { search_launches, search_runs } = dumpGenerator(
        reopened.connection(),
      );

      expect(search_launches).toEqual([
        {
          id: 1,
          started_at: "2026-11-02T07:00:00.000Z",
          finished_at: "2026-11-02T14:05:00.000Z",
          trigger: "job",
        },
        {
          id: 2,
          started_at: "2026-11-03T07:00:00.000Z",
          finished_at: "2026-11-03T07:01:00.000Z",
          trigger: "job",
        },
      ]);
      expect(search_runs.map((run) => run.launch_id)).toEqual([1, 1, 2]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("un export d'avant les Recherches se restaure de même", () => {
    const { db, searchId, linkedin } = fresh();
    const exported = dumpGenerator(db);
    const old = {
      ...exported,
      search_launches: undefined,
      search_runs: oldRuns.map(([started_at, finished_at], index) => ({
        id: index + 1,
        started_at,
        finished_at,
        search_id: searchId,
        plateforme_id: linkedin.id,
        seen: 1,
        created: 1,
        rejected: 0,
        error: null,
      })),
    };

    loadGenerator(db, JSON.parse(JSON.stringify(old)));

    const restored = dumpGenerator(db);
    expect(restored.search_launches.map((launch) => launch.started_at)).toEqual(
      ["2026-11-02T07:00:00.000Z", "2026-11-03T07:00:00.000Z"],
    );
    expect(restored.search_runs.map((run) => run.launch_id)).toEqual([1, 1, 2]);
  });
});
