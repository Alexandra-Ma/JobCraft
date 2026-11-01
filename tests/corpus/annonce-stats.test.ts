import { describe, expect, it } from "vitest";
import { type AnnonceStatsRow, annonceStatsFor } from "@/corpus/annonce-stats";

const today = "2026-11-01";

const rows: AnnonceStatsRow[] = [
  // This week (from Monday 2026-10-26).
  { addedOn: "2026-10-26", status: "retenue", plateforme: "LinkedIn" },
  { addedOn: "2026-10-27", status: "a-traiter", plateforme: "LinkedIn" },
  { addedOn: "2026-10-28", status: "ecartee", plateforme: "Indeed" },
  { addedOn: "2026-10-30", status: "retenue" },
  { addedOn: "2026-11-01", status: "expiree", plateforme: "LinkedIn" },
  // Earlier in October.
  { addedOn: "2026-10-05", status: "non-retenue", plateforme: "Indeed" },
  // Tomorrow: not yet.
  { addedOn: "2026-11-02", status: "a-traiter", plateforme: "Indeed" },
];

describe("les statistiques des Annonces", () => {
  it("comptent les Annonces ajoutées dans la semaine, leur devenir et leur taux de transformation", () => {
    const stats = annonceStatsFor(rows, "week", today);

    expect(stats).toMatchObject({
      added: 5,
      kept: 2,
      rate: 0.4,
      setAside: 1,
      notKept: 0,
      expired: 1,
    });
  });

  it("répartissent par Plateforme, la plus fournie d'abord, sans Plateforme en dernier", () => {
    expect(annonceStatsFor(rows, "week", today).byPlateforme).toEqual([
      { name: "LinkedIn", added: 3, kept: 1, share: 3 / 5, rate: 1 / 3 },
      { name: "Indeed", added: 1, kept: 0, share: 1 / 5, rate: 0 },
      { added: 1, kept: 1, share: 1 / 5, rate: 1 },
    ]);
  });

  it("prennent tout le mois, ou tout, selon la période", () => {
    expect(annonceStatsFor(rows, "month", "2026-10-31").added).toBe(5);
    expect(annonceStatsFor(rows, "all", today)).toMatchObject({
      added: 6,
      notKept: 1,
    });
  });

  it("sans Annonce ajoutée, pas de taux ni de Plateforme", () => {
    expect(annonceStatsFor([], "week", today)).toEqual({
      added: 0,
      kept: 0,
      setAside: 0,
      notKept: 0,
      expired: 0,
      byPlateforme: [],
    });
  });
});
