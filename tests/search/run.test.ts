import { afterEach, describe, expect, it } from "vitest";
import { openAnnonceStore } from "@/corpus/annonce-store";
import {
  openSearchRunStore,
  type SearchRunStore,
} from "@/corpus/search-run-store";
import { openSearchStore, type SearchInput } from "@/corpus/search-store";
import { type CorpusStore, openCorpusStore } from "@/corpus/store";
import type {
  Card,
  Connecteur,
  Detailed,
  Listed,
  Offer,
} from "@/search/connectors/types";
import type { Criteria } from "@/search/criteria";
import type { OfferReader, Reading } from "@/search/reading";
import { launchSearch, type RunOptions } from "@/search/run";

const opened: CorpusStore[] = [];

/** A finished Recherche « job » started at `at`, to record runs in. */
function pastLaunch(runs: SearchRunStore, at: string) {
  const start = runs.startLaunch("job", new Date(at));
  if (!start.started) throw new Error("Une Recherche est déjà en cours.");
  runs.finishLaunch(start.launchId, new Date(at));
  return start.launchId;
}

/**
 * A Recherche « job » taken and run to its end: its reports. Without a reader given,
 * no LLM: a Profil that needs one stops.
 */
async function runSearches({
  reader = { unavailable: "Pas de LLM dans ce test." },
  ...options
}: Omit<RunOptions, "reader"> & { reader?: OfferReader }) {
  const outcome = await launchSearch({ ...options, reader, trigger: "job" });
  if (!outcome.started) throw new Error("Une Recherche est déjà en cours.");
  return outcome.reports;
}
afterEach(() => {
  for (const store of opened.splice(0)) store.close();
});

const card = (id: string, title = `Développeur ${id}`): Card => ({
  externalId: id,
  url: `https://www.linkedin.com/jobs/view/${id}`,
  title,
  company: "Acme",
  postedAt: "2026-11-01",
});

/**
 * A fake LinkedIn: its pages of offers, what each offer's page answers (an open offer
 * by default), and every request it was asked, in order.
 */
function fakeLinkedin(
  pages: (Card[] | Listed)[],
  details: Record<string, Partial<Offer> | Detailed> = {},
) {
  const asked: string[] = [];
  const connecteur: Connecteur = {
    plateforme: "LinkedIn",
    maxPages: 4,
    detailRequest: true,
    async list(_criteria, offset) {
      asked.push(`list:${offset}`);
      let read = 0;
      for (const page of pages) {
        if (read === offset) {
          return Array.isArray(page) ? { ok: true, cards: page } : page;
        }
        read += Array.isArray(page) ? page.length : 0;
      }
      return { ok: true, cards: [] };
    },
    async detail(card) {
      asked.push(`detail:${card.externalId}`);
      const answer = details[card.externalId];
      if (answer && "ok" in answer) return answer;
      return {
        ok: true,
        offer: {
          text: `Le texte de l'offre ${card.externalId}.`,
          title: card.title,
          company: "Acme",
          postedAt: "2026-11-01",
          closed: false,
          ...answer,
        },
      };
    },
  };
  return { connecteur, asked };
}

/** A database of its own, with Recherches on LinkedIn. */
function fresh(...inputs: Partial<SearchInput>[]) {
  const corpus = openCorpusStore(":memory:");
  opened.push(corpus);
  const db = corpus.connection();
  const annonces = openAnnonceStore(db);
  const searches = openSearchStore(db);
  const linkedin = annonces
    .plateformes()
    .find((plateforme) => plateforme.name === "LinkedIn");
  if (!linkedin) throw new Error("LinkedIn est une Plateforme de départ.");
  const ids = inputs.map((input) =>
    searches.create({
      name: "Développeur web",
      criteria: {
        keywords: "développeur web",
        location: { kind: "france" },
        contracts: [],
        workModes: [],
        maxAge: "day",
        excludedWords: ["senior"],
        excludedCompanies: [],
      },
      plateformeIds: [linkedin.id],
      paused: false,
      ...input,
    }),
  );
  return {
    db,
    annonces,
    searches,
    runs: openSearchRunStore(db),
    ids,
    linkedin,
  };
}

let pauses = 0;
const pause = async () => {
  pauses += 1;
};

describe("la recherche quotidienne", () => {
  it("crée une Annonce à traiter par offre nouvelle et ouverte, liée à sa Recherche", async () => {
    const { db, annonces, searches, ids } = fresh({});
    const { connecteur } = fakeLinkedin([[card("1"), card("2")]], {
      "2": { deadline: "2026-12-01" },
    });

    const [report] = await runSearches({
      db,
      connecteurs: [connecteur],
      pause,
    });

    expect(report).toEqual({
      search: "Développeur web",
      plateforme: "LinkedIn",
      seen: 2,
      created: 2,
      rejected: 0,
    });
    const saved = annonces.list();
    expect(saved).toHaveLength(2);
    expect(saved.find((row) => row.annonce.url?.endsWith("/2"))).toMatchObject({
      status: "a-traiter",
      annonce: {
        text: "Le texte de l'offre 2.",
        plateforme: "LinkedIn",
        extraction: "page-text",
        company: "Acme",
        keywords: [],
        postedAt: "2026-11-01",
        deadline: "2026-12-01",
      },
    });
    expect(searches.get(ids[0] ?? 0)?.annonceCount).toBe(2);
  });

  it("ne demande jamais deux fois la page d'une offre vue, même supprimée", async () => {
    const { db, annonces, connecteurs } = (() => {
      const base = fresh({});
      return { ...base, connecteurs: [fakeLinkedin([[card("1")]]).connecteur] };
    })();
    await runSearches({ db, connecteurs, pause });
    const [annonce] = annonces.list();
    annonces.remove(annonce?.id ?? 0);

    const again = fakeLinkedin([[card("1")]]);
    const [report] = await runSearches({
      db,
      connecteurs: [again.connecteur],
      pause,
    });

    expect(again.asked).toEqual(["list:0", "list:1"]);
    expect(report).toMatchObject({ seen: 1, created: 0 });
    expect(annonces.list()).toEqual([]);
  });

  it("une offre trouvée par deux Recherches : une seule Annonce, qui garde les deux", async () => {
    const { db, annonces, searches, ids } = fresh(
      { name: "Dev web" },
      { name: "Dev React" },
    );
    const { connecteur, asked } = fakeLinkedin([[card("1")]]);

    await runSearches({ db, connecteurs: [connecteur], pause });

    expect(annonces.list()).toHaveLength(1);
    expect(asked.filter((request) => request.startsWith("detail"))).toEqual([
      "detail:1",
    ]);
    for (const id of ids) expect(searches.get(id)?.annonceCount).toBe(1);
  });

  it("écarte les offres closes et les mots exclus, et s'en souvient", async () => {
    const { db, annonces, runs, linkedin } = fresh({});
    const { connecteur } = fakeLinkedin(
      [[card("1"), card("2", "Développeur senior")]],
      { "1": { closed: true } },
    );

    const [report] = await runSearches({
      db,
      connecteurs: [connecteur],
      pause,
    });

    expect(report).toMatchObject({ seen: 2, created: 0, rejected: 2 });
    expect(annonces.list()).toEqual([]);
    expect(runs.seen(linkedin.id, "1")?.outcome).toBe("closed");
    expect(runs.seen(linkedin.id, "2")?.outcome).toBe("excluded-word");
  });

  it("un contrat que la Recherche ne veut pas : écartée pour elle seule, une autre la garde", async () => {
    const { db, annonces, runs, linkedin } = fresh(
      {
        name: "A en CDI",
        criteria: {
          keywords: "développeur",
          location: { kind: "france" },
          contracts: ["cdi"],
          workModes: [],
          maxAge: "day",
          excludedWords: [],
          excludedCompanies: [],
        },
      },
      { name: "B en CDD" },
    );
    const { connecteur } = fakeLinkedin([[card("1")]], {
      "1": { contracts: ["cdd"] },
    });

    const reports = await runSearches({ db, connecteurs: [connecteur], pause });

    expect(reports.map((report) => [report.search, report.rejected])).toEqual([
      ["A en CDI", 1],
      ["B en CDD", 0],
    ]);
    expect(annonces.list()).toHaveLength(1);
    expect(runs.seen(linkedin.id, "1")?.outcome).toBe("imported");
  });

  it("reprend à l'exécution suivante une offre dont la page n'a pas pu être lue", async () => {
    const { db, annonces } = fresh({});
    const failing = fakeLinkedin([[card("1")]], {
      "1": { ok: false, kind: "failed", reason: "Réponse 500." },
    });
    await runSearches({ db, connecteurs: [failing.connecteur], pause });
    expect(annonces.list()).toEqual([]);

    await runSearches({
      db,
      connecteurs: [fakeLinkedin([[card("1")]]).connecteur],
      pause,
    });

    expect(annonces.list()).toHaveLength(1);
  });

  it("au premier refus, s'arrête pour la Plateforme, le dit et le consigne", async () => {
    const { db, annonces, runs, ids } = fresh({}, { name: "Dev React" });
    const { connecteur, asked } = fakeLinkedin([[card("1"), card("2")]], {
      "1": { ok: false, kind: "refused", reason: "LinkedIn refuse (429)." },
    });

    const reports = await runSearches({
      db,
      connecteurs: [connecteur],
      pause,
    });

    expect(asked).toEqual(["list:0", "detail:1"]);
    expect(annonces.list()).toEqual([]);
    expect(reports.map((report) => report.error)).toEqual([
      "LinkedIn refuse (429).",
      "LinkedIn refuse (429).",
    ]);
    // The Recherches by name: « Dev React », then « Développeur web ».
    expect(runs.runs().map((run) => [run.searchId, run.error])).toEqual(
      ids.toReversed().map((id) => [id, "LinkedIn refuse (429)."]),
    );
  });

  it("lit au plus quatre pages, attend entre deux requêtes, ignore une Recherche en pause", async () => {
    const { db, annonces } = fresh({}, { name: "En pause", paused: true });
    const pages = [0, 1, 2, 3, 4].map((page) => [card(`p${page}`)]);
    const { connecteur, asked } = fakeLinkedin(pages);
    pauses = 0;

    await runSearches({ db, connecteurs: [connecteur], pause });

    expect(asked.filter((request) => request.startsWith("list"))).toEqual([
      "list:0",
      "list:1",
      "list:2",
      "list:3",
    ]);
    expect(annonces.list()).toHaveLength(4);
    expect(pauses).toBe(asked.length - 1);
  });

  it("une offre déjà ajoutée à la main par son lien n'est pas dédoublée", async () => {
    const { db, annonces, searches, ids } = fresh({});
    annonces.insert({
      text: "Collée à la main.",
      url: "https://www.linkedin.com/jobs/view/1",
      plateforme: "LinkedIn",
      extraction: "pasted",
      title: "Développeur 1",
      keywords: [],
    });

    const [report] = await runSearches({
      db,
      connecteurs: [fakeLinkedin([[card("1")]]).connecteur],
      pause,
    });

    expect(report?.created).toBe(0);
    expect(annonces.list()).toHaveLength(1);
    expect(searches.get(ids[0] ?? 0)?.annonceCount).toBe(1);
  });

  it("compte une fois chaque offre qu'une Recherche a rencontrée, d'un jour à l'autre", async () => {
    const { db, searches, ids } = fresh({});
    for (let day = 0; day < 2; day += 1) {
      await runSearches({
        db,
        connecteurs: [fakeLinkedin([[card("1"), card("2")]]).connecteur],
        pause,
      });
    }

    expect(searches.seenCounts().get(ids[0] ?? 0)).toBe(2);
  });

  it("une Recherche qui n'a rien trouvé se supprime pour de bon, avec ses exécutions", async () => {
    const { db, searches, runs, ids } = fresh({});
    await runSearches({
      db,
      connecteurs: [
        fakeLinkedin([[card("1", "Développeur senior")]]).connecteur,
      ],
      pause,
    });

    expect(searches.remove(ids[0] ?? 0)).toBe("deleted");
    expect(runs.runs()).toEqual([]);
    expect(searches.seenCounts().size).toBe(0);
  });

  it("une Recherche supprimée pendant l'exécution ne l'interrompt pas", async () => {
    const { db, annonces, searches, runs, ids } = fresh({});
    const { connecteur } = fakeLinkedin([[card("1")]]);
    const listing = connecteur.list;
    connecteur.list = async (criteria, offset) => {
      // Alexandra deletes the Recherche while LinkedIn answers.
      searches.remove(ids[0] ?? 0);
      return listing(criteria, offset);
    };

    await runSearches({ db, connecteurs: [connecteur], pause });

    expect(annonces.list()).toHaveLength(1);
    expect(searches.foundBy()).toEqual([]);
    expect(runs.runs()).toEqual([]);
  });

  it("oublie les exécutions de plus de 90 jours", async () => {
    const { db, runs, ids, linkedin } = fresh({});
    runs.addRun({
      launchId: pastLaunch(runs, "2026-01-01T07:00:00.000Z"),
      startedAt: "2026-01-01T07:00:00.000Z",
      finishedAt: "2026-01-01T07:01:00.000Z",
      searchId: ids[0] ?? 0,
      plateformeId: linkedin.id,
      seen: 0,
      created: 0,
      rejected: 0,
    });

    await runSearches({
      db,
      connecteurs: [fakeLinkedin([]).connecteur],
      now: () => new Date("2026-11-03T07:00:00.000Z"),
      pause,
    });

    expect(runs.runs().map((run) => run.startedAt)).toEqual([
      "2026-11-03T07:00:00.000Z",
    ]);
    const now = new Date("2026-11-03T07:00:00.000Z");
    expect(runs.journal(now).map((launch) => launch.startedAt)).toEqual([
      "2026-11-03T07:00:00.000Z",
    ]);
  });
});

describe("ce que les Recherches ont trouvé", () => {
  it("la dernière recherche quotidienne : les exécutions de son jour, à Paris", () => {
    const { runs, ids, linkedin } = fresh({});
    const run = (startedAt: string, created: number) =>
      runs.addRun({
        launchId: pastLaunch(runs, startedAt),
        startedAt,
        finishedAt: startedAt,
        searchId: ids[0] ?? 0,
        plateformeId: linkedin.id,
        seen: created,
        created,
        rejected: 0,
      });
    run("2026-11-01T07:00:00.000Z", 5);
    // 8 a.m. and 9 a.m. in Paris, the 2nd of November: the same daily search.
    run("2026-11-02T07:00:00.000Z", 2);
    run("2026-11-02T08:00:00.000Z", 1);

    expect(runs.lastRuns().map((one) => one.created)).toEqual([2, 1]);
  });

  it("dit quelle Recherche a trouvé quelle Annonce", async () => {
    const { db, searches, ids } = fresh({ name: "A" }, { name: "B" });
    await runSearches({
      db,
      connecteurs: [fakeLinkedin([[card("1")]]).connecteur],
      pause,
    });

    expect(
      searches
        .foundBy()
        .map((link) => link.searchId)
        .toSorted(),
    ).toEqual(ids.toSorted());
  });
});

/** Criteria wanting remote work only, and nothing else excluded. */
const remoteOnly: Criteria = {
  keywords: "développeur",
  location: { kind: "france" },
  contracts: [],
  workModes: ["remote"],
  maxAge: "day",
  excludedWords: [],
  excludedCompanies: [],
};

/**
 * A fake LLM: what it reads in each offer (by the id that ends its title), or the
 * error it throws; and the titles it was asked to read.
 */
function fakeReader(readings: Record<string, Partial<Reading> | Error>) {
  const asked: string[] = [];
  const reader: OfferReader = {
    async read(offer) {
      asked.push(offer.title);
      const answer = readings[offer.title.split(" ").at(-1) ?? ""];
      if (answer instanceof Error) throw answer;
      return {
        reading: { workModes: [], contracts: [], ...answer },
        model: "fake",
        inputTokens: 10,
        outputTokens: 2,
      };
    },
  };
  return { reader, asked };
}

describe("le Mode de travail et le contrat lus dans le texte (ADR 0013)", () => {
  it("écarte une offre sur site ou muette pour un Profil en télétravail, garde les offres au choix", async () => {
    const { db, annonces } = fresh({ criteria: remoteOnly });
    const { reader } = fakeReader({
      "1": { workModes: ["on-site"] },
      "2": { workModes: ["remote"] },
      "3": { workModes: ["hybrid", "remote"] },
      "4": {},
    });

    const [report] = await runSearches({
      db,
      connecteurs: [
        fakeLinkedin([[card("1"), card("2"), card("3"), card("4")]]).connecteur,
      ],
      reader,
      pause,
    });

    expect(report).toMatchObject({ seen: 4, created: 2, rejected: 2 });
    expect(
      annonces
        .list()
        .map((row) => row.annonce.url?.split("/").at(-1))
        .toSorted(),
    ).toEqual(["2", "3"]);
  });

  it("un Connecteur qui ne donne qu'un extrait garde l'offre muette pour un Profil en télétravail (ADR 0014)", async () => {
    const { db, annonces } = fresh({ criteria: remoteOnly });
    const { reader } = fakeReader({
      "1": { workModes: ["on-site"] },
      "2": { workModes: ["remote"] },
      "3": {},
    });
    const { connecteur } = fakeLinkedin([[card("1"), card("2"), card("3")]]);

    const [report] = await runSearches({
      db,
      connecteurs: [{ ...connecteur, excerptOnly: true }],
      reader,
      pause,
    });

    expect(report).toMatchObject({ seen: 3, created: 2, rejected: 1 });
    expect(
      annonces
        .list()
        .map((row) => row.annonce.url?.split("/").at(-1))
        .toSorted(),
    ).toEqual(["2", "3"]);
  });

  it("une offre écartée pour un Profil reste due à un autre", async () => {
    const { db, annonces, runs, linkedin } = fresh(
      { name: "A en télétravail", criteria: remoteOnly },
      { name: "B partout" },
    );
    const { reader } = fakeReader({ "1": { workModes: ["on-site"] } });

    const reports = await runSearches({
      db,
      connecteurs: [fakeLinkedin([[card("1")]]).connecteur],
      reader,
      pause,
    });

    expect(reports.map((report) => [report.search, report.created])).toEqual([
      ["A en télétravail", 0],
      ["B partout", 1],
    ]);
    expect(annonces.list()).toHaveLength(1);
    expect(runs.seen(linkedin.id, "1")?.outcome).toBe("imported");
  });

  it("ne lit rien pour un Profil qui ne coche ni contrat ni Mode de travail", async () => {
    const { db, annonces } = fresh({});
    const { reader, asked } = fakeReader({});

    await runSearches({
      db,
      connecteurs: [fakeLinkedin([[card("1")]]).connecteur],
      reader,
      pause,
    });

    expect(asked).toEqual([]);
    expect(annonces.list()).toHaveLength(1);
  });

  it("ne lit que ce que la Plateforme ne dit pas : son contrat l'emporte", async () => {
    const { db, annonces } = fresh({
      criteria: { ...remoteOnly, contracts: ["cdi"] },
    });
    // The text says CDI; the Plateforme says CDD, and is believed.
    const { reader, asked } = fakeReader({
      "1": { workModes: ["remote"], contracts: ["cdi"] },
      "2": { workModes: ["remote"], contracts: ["cdd"] },
    });

    await runSearches({
      db,
      connecteurs: [
        fakeLinkedin([[card("1"), card("2")]], {
          "1": { contracts: ["cdd"] },
          "2": { contracts: ["cdi"] },
        }).connecteur,
      ],
      reader,
      pause,
    });

    // Offer 1 is set aside by its Plateforme before any reading.
    expect(asked).toEqual(["Développeur 2"]);
    expect(annonces.list().map((row) => row.annonce.url)).toEqual([
      card("2").url,
    ]);
  });

  it("une lecture qui échoue : l'offre est reprise à l'exécution suivante, l'erreur est dite", async () => {
    const { db, annonces, runs, linkedin } = fresh({ criteria: remoteOnly });

    const [first] = await runSearches({
      db,
      connecteurs: [fakeLinkedin([[card("1")]]).connecteur],
      reader: fakeReader({ "1": new Error("Réponse 529.") }).reader,
      pause,
    });

    expect(first?.error).toBe("Lecture de l'offre par le LLM : Réponse 529.");
    expect(runs.seen(linkedin.id, "1")?.outcome).toBe("detail-failed");
    expect(annonces.list()).toHaveLength(0);

    await runSearches({
      db,
      connecteurs: [fakeLinkedin([[card("1")]]).connecteur],
      reader: fakeReader({ "1": { workModes: ["remote"] } }).reader,
      pause,
    });

    expect(annonces.list()).toHaveLength(1);
  });

  it("sans LLM : le Profil s'arrête à la première offre à lire, sans rien importer", async () => {
    const { db, annonces, runs, linkedin } = fresh({ criteria: remoteOnly });
    const { connecteur, asked } = fakeLinkedin([[card("1"), card("2")]]);

    const [report] = await runSearches({
      db,
      connecteurs: [connecteur],
      reader: { unavailable: "Aucun LLM." },
      pause,
    });

    expect(report?.error).toBe("Aucun LLM.");
    expect(asked).toEqual(["list:0", "detail:1"]);
    expect(annonces.list()).toHaveLength(0);
    // Not seen: the next Recherche reads it.
    expect(runs.seen(linkedin.id, "1")).toBeUndefined();
  });
});

describe("une offre n'est lue qu'une fois (ADR 0013)", () => {
  it("un autre Profil qui l'écarte ne la redemande pas à la Plateforme ni au LLM", async () => {
    const { db } = fresh({ name: "A en télétravail", criteria: remoteOnly });
    const { reader, asked: read } = fakeReader({
      "1": { workModes: ["on-site"] },
    });
    const linkedin = fakeLinkedin([[card("1")]]);
    await runSearches({
      db,
      connecteurs: [linkedin.connecteur],
      reader,
      pause,
    });
    openSearchStore(db).create({
      name: "B en télétravail",
      criteria: remoteOnly,
      plateformeIds: [
        openAnnonceStore(db)
          .plateformes()
          .find((plateforme) => plateforme.name === "LinkedIn")?.id ?? 0,
      ],
      paused: false,
    });

    const reports = await runSearches({
      db,
      connecteurs: [linkedin.connecteur],
      reader,
      pause,
    });

    expect(read).toEqual(["Développeur 1"]);
    expect(linkedin.asked.filter((ask) => ask.startsWith("detail"))).toEqual([
      "detail:1",
    ]);
    expect(reports.map((report) => report.rejected)).toEqual([1, 1]);
  });

  it("un autre Profil qui la garde redemande sa page, sans la relire", async () => {
    const { db, annonces } = fresh(
      { name: "A en télétravail", criteria: remoteOnly },
      {
        name: "B en CDI",
        criteria: { ...remoteOnly, workModes: [], contracts: ["cdi"] },
      },
    );
    const { reader, asked: read } = fakeReader({
      "1": { workModes: ["on-site"], contracts: ["cdi"] },
    });
    const linkedin = fakeLinkedin([[card("1")]]);

    await runSearches({
      db,
      connecteurs: [linkedin.connecteur],
      reader,
      pause,
    });

    expect(read).toEqual(["Développeur 1"]);
    expect(linkedin.asked.filter((ask) => ask.startsWith("detail"))).toEqual([
      "detail:1",
      "detail:1",
    ]);
    expect(annonces.list()).toHaveLength(1);
  });

  it("garde ce que la Plateforme dit plutôt que ce que le texte semble dire", async () => {
    const { db, runs, linkedin } = fresh({ criteria: remoteOnly });
    await runSearches({
      db,
      connecteurs: [
        fakeLinkedin([[card("1")]], { "1": { contracts: ["cdd"] } }).connecteur,
      ],
      reader: fakeReader({ "1": { workModes: ["remote"], contracts: ["cdi"] } })
        .reader,
      pause,
    });

    expect(runs.reading(linkedin.id, "1")).toEqual({
      workModes: ["remote"],
      contracts: ["cdd"],
    });
  });
});

describe("le coût des lectures (ADR 0013)", () => {
  it("cumule les tokens des lectures d'une exécution ; rien sans lecture", async () => {
    const { db, runs } = fresh(
      { name: "A en télétravail", criteria: remoteOnly },
      { name: "B partout" },
    );

    await runSearches({
      db,
      connecteurs: [fakeLinkedin([[card("1"), card("2")]]).connecteur],
      reader: fakeReader({
        "1": { workModes: ["remote"] },
        "2": { workModes: ["remote"] },
      }).reader,
      pause,
    });

    expect(runs.runs().map((run) => run.cost)).toEqual([
      { model: "fake", inputTokens: 20, outputTokens: 4 },
      undefined,
    ]);
  });
});
