import type { AnnonceStatus } from "./annonce-store.ts";
import { periodStart, type StatsPeriod } from "./candidature-stats.ts";

/** An Annonce as its statistics read it: the day it was added, where it stands, its Plateforme. */
export type AnnonceStatsRow = {
  /** The day it was added, `YYYY-MM-DD` in Paris. */
  addedOn: string;
  status: AnnonceStatus;
  plateforme?: string;
};

/** How the Annonces added on a Plateforme fared (`name` absent: without Plateforme). */
export type PlateformeStats = {
  name?: string;
  added: number;
  kept: number;
  /** Its part of the Annonces added in the period, from 0 to 1. */
  share: number;
  /** Kept ÷ added, from 0 to 1. */
  rate: number;
};

/** What became of the Annonces added in a period (2026-11-01). */
export type AnnonceStats = {
  added: number;
  /** Those answered: they have their Candidature (« retenue »). */
  kept: number;
  /** Kept ÷ added, from 0 to 1; `undefined` when none was added. */
  rate?: number;
  setAside: number;
  notKept: number;
  expired: number;
  /** The most added first; those without Plateforme last. */
  byPlateforme: PlateformeStats[];
};

/** The statistics of the Annonces added in the period that holds `today`. */
export function annonceStatsFor(
  rows: readonly AnnonceStatsRow[],
  period: StatsPeriod,
  today: string,
): AnnonceStats {
  const start = periodStart(period, today);
  const added = rows.filter(
    (row) =>
      (start === undefined || row.addedOn >= start) && row.addedOn <= today,
  );
  const count = (status: AnnonceStatus, among = added) =>
    among.filter((row) => row.status === status).length;
  const groups = new Map<string | undefined, AnnonceStatsRow[]>();
  for (const row of added) {
    groups.set(row.plateforme, [...(groups.get(row.plateforme) ?? []), row]);
  }
  const byPlateforme = [...groups]
    .map(([name, among]) => ({
      ...(name === undefined ? {} : { name }),
      added: among.length,
      kept: count("retenue", among),
      share: among.length / added.length,
      rate: count("retenue", among) / among.length,
    }))
    .toSorted(
      (a, b) =>
        Number(a.name === undefined) - Number(b.name === undefined) ||
        b.added - a.added ||
        (a.name ?? "").localeCompare(b.name ?? "", "fr"),
    );
  const kept = count("retenue");
  return {
    added: added.length,
    kept,
    ...(added.length > 0 ? { rate: kept / added.length } : {}),
    setAside: count("ecartee"),
    notKept: count("non-retenue"),
    expired: count("expiree"),
    byPlateforme,
  };
}
