import { describe, expect, it } from "vitest";
import type { StatsEvent } from "@/corpus/candidature-stats";
import { searchStats } from "@/search/search-stats";

const status = (candidatureId: number, to: string): StatsEvent => ({
  candidatureId,
  candidatureType: "annonce",
  type: "status",
  to,
  declaredAt: "2026-11-02",
});

const data = {
  seenCounts: new Map([
    [1, 40],
    [2, 3],
  ]),
  foundBy: [
    { annonceId: 10, searchId: 1 },
    { annonceId: 11, searchId: 1 },
    { annonceId: 12, searchId: 1 },
    // Found by both Recherches: counts for each.
    { annonceId: 11, searchId: 2 },
  ],
  annonceStatuses: new Map([
    [10, "retenue" as const],
    [11, "retenue" as const],
    [12, "a-traiter" as const],
  ]),
  candidatureOf: new Map([
    [10, 100],
    [11, 101],
  ]),
  events: [
    status(100, "envoyee"),
    status(100, "relancee"),
    status(100, "entretien"),
    status(101, "envoyee"),
    // Another Candidature, not from these Recherches.
    status(102, "envoyee"),
  ],
};

describe("les statistiques d'une Recherche", () => {
  it("compte les offres vues, les Annonces, les retenues, les envoyées et les entretiens", () => {
    expect(searchStats(1, data)).toEqual({
      seen: 40,
      annonces: 3,
      retained: 2,
      sent: 2,
      interviews: 1,
    });
  });

  it("une Annonce trouvée par deux Recherches compte pour chacune", () => {
    expect(searchStats(2, data)).toEqual({
      seen: 3,
      annonces: 1,
      retained: 1,
      sent: 1,
      interviews: 0,
    });
  });

  it("une Recherche qui n'a rien rencontré : zéro partout", () => {
    expect(searchStats(3, data)).toEqual({
      seen: 0,
      annonces: 0,
      retained: 0,
      sent: 0,
      interviews: 0,
    });
  });
});
