import { afterEach, describe, expect, it } from "vitest";
import { openAnnonceStore } from "@/corpus/annonce-store";
import {
  periodStart,
  type StatsEvent,
  statsFor,
} from "@/corpus/candidature-stats";
import { openCandidatureStore } from "@/corpus/candidature-store";
import { type CorpusStore, openCorpusStore } from "@/corpus/store";

describe("le début d'une période, à Paris", () => {
  it("la semaine commence le lundi, même un dimanche", () => {
    // 2026-10-31 is a Saturday, 2026-11-01 a Sunday, 2026-11-02 a Monday.
    expect(periodStart("semaine", "2026-10-31")).toBe("2026-10-26");
    expect(periodStart("semaine", "2026-11-01")).toBe("2026-10-26");
    expect(periodStart("semaine", "2026-11-02")).toBe("2026-11-02");
  });

  it("le mois, le trimestre, et tout", () => {
    expect(periodStart("mois", "2026-10-31")).toBe("2026-10-01");
    expect(periodStart("trimestre", "2026-10-31")).toBe("2026-10-01");
    expect(periodStart("trimestre", "2026-09-30")).toBe("2026-07-01");
    expect(periodStart("trimestre", "2026-01-15")).toBe("2026-01-01");
    expect(periodStart("tout", "2026-10-31")).toBeUndefined();
  });

  it("une semaine à cheval sur deux années commence en décembre", () => {
    expect(periodStart("semaine", "2027-01-01")).toBe("2026-12-28");
  });
});

const event = (
  candidatureId: number,
  type: string,
  declaredAt: string,
  to?: string,
  candidatureType: StatsEvent["candidatureType"] = "annonce",
): StatsEvent => ({
  candidatureId,
  candidatureType,
  type,
  declaredAt,
  ...(to ? { to } : {}),
});

describe("les statistiques d'une période", () => {
  const today = "2026-10-31";
  const events: StatsEvent[] = [
    // 1: sent this week, relaunched twice, then an interview.
    event(1, "status", "2026-10-27", "envoyee"),
    event(1, "relance", "2026-10-28"),
    event(1, "relance", "2026-10-29"),
    event(1, "status", "2026-10-30", "entretien"),
    // 2: sent this week, refused.
    event(2, "status", "2026-10-26", "envoyee"),
    event(2, "status", "2026-10-31", "refusee"),
    // 3: sent last month, an offer this week.
    event(3, "status", "2026-09-15", "envoyee"),
    event(3, "status", "2026-10-28", "offre"),
    // 4: a Transmission: never counted.
    event(4, "status", "2026-10-27", "envoyee", "transmission"),
    // 5: declared tomorrow: not yet.
    event(5, "status", "2026-11-01", "envoyee"),
  ];

  it("compte la semaine : chaque relance, chaque Candidature une fois par statut", () => {
    expect(statsFor(events, "semaine", today)).toEqual({
      sent: 2,
      relances: 2,
      interviews: 1,
      refusals: 1,
      offers: 1,
      interviewRate: 0.5,
    });
  });

  it("compte tout : le taux suit les Candidatures envoyées, une offre vaut un entretien", () => {
    expect(statsFor(events, "tout", today)).toMatchObject({
      sent: 3,
      interviewRate: 2 / 3,
    });
  });

  it("sans Candidature envoyée, pas de taux", () => {
    expect(statsFor([], "mois", today)).toEqual({
      sent: 0,
      relances: 0,
      interviews: 0,
      refusals: 0,
      offers: 0,
    });
  });
});

describe("les événements du Journal", () => {
  const opened: CorpusStore[] = [];
  afterEach(() => {
    for (const store of opened.splice(0)) store.close();
  });

  it("donnent les statuts atteints et les relances, datés au jour", () => {
    const corpus = openCorpusStore(":memory:");
    opened.push(corpus);
    const db = corpus.connection();
    const annonceId = openAnnonceStore(db).insert({
      text: "Offre",
      extraction: "pasted",
      title: "Dev",
      company: "Acme",
      keywords: [],
    });
    const candidatures = openCandidatureStore(db);
    const created = candidatures.createForAnnonce({
      annonceId,
      status: "envoyee",
      sentAt: "2026-10-27",
    });
    if (!created.ok) throw new Error(created.refusal);
    candidatures.relance(created.id, "2026-10-29");

    const events = candidatures.statsEvents();

    expect(statsFor(events, "semaine", "2026-10-31")).toMatchObject({
      sent: 1,
      relances: 1,
    });
    expect(events.every((stats) => stats.declaredAt.length === 10)).toBe(true);
  });
});
