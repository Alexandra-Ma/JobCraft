import type { DatabaseSync } from "node:sqlite";
import { openAnnonceStore } from "../corpus/annonce-store.ts";
import {
  type LaunchTrigger,
  openSearchRunStore,
  type RunCost,
} from "../corpus/search-run-store.ts";
import { openSearchStore } from "../corpus/search-store.ts";
import type { Card, Connecteur } from "./connectors/types.ts";
import { mismatchOf, needsReading, rejectionOf } from "./filter.ts";
import type { OfferReader, ReadResult } from "./reading.ts";

/** What a run of a Recherche on a Plateforme did. */
export type RunReport = {
  search: string;
  plateforme: string;
  seen: number;
  created: number;
  rejected: number;
  error?: string;
};

/**
 * What a Recherche needs: the database, the Connecteurs, what reads the text of the
 * offers (ADR 0013), the clock, the pause.
 */
export type RunOptions = {
  db: DatabaseSync;
  connecteurs: readonly Connecteur[];
  reader: OfferReader;
  now?: () => Date;
  pause: () => Promise<void>;
};

/** A Recherche asked for: done, with its reports, or not started because one runs. */
export type LaunchOutcome =
  | { started: true; reports: RunReport[] }
  | { started: false; since: string };

/** Takes a Recherche, then runs it to its end; or says since when another one runs. */
export async function launchSearch({
  trigger,
  ...options
}: RunOptions & { trigger: LaunchTrigger }): Promise<LaunchOutcome> {
  const now = options.now ?? (() => new Date());
  const start = openSearchRunStore(options.db).startLaunch(trigger, now());
  if (!start.started) return start;
  return {
    started: true,
    reports: await runSearches({ ...options, launchId: start.launchId }),
  };
}

/**
 * A Recherche (ADR 0011), already taken with `startLaunch`: every active Profil de
 * recherche on each of its Plateformes with a Connecteur. The new offers still open
 * become Annonces à traiter; each offer is remembered, so that none comes back.
 * `pause` waits between two requests to a Plateforme; one that refuses a request is
 * not asked again in this Recherche. Whatever happens, the Recherche ends, and frees
 * the lock.
 */
export async function runSearches({
  db,
  launchId,
  connecteurs,
  reader,
  now = () => new Date(),
  pause,
}: RunOptions & { launchId: number }): Promise<RunReport[]> {
  const runs = openSearchRunStore(db);
  try {
    runs.purge(now());
    return await searchAll({ db, launchId, connecteurs, reader, now, pause });
  } finally {
    runs.finishLaunch(launchId, now());
  }
}

async function searchAll({
  db,
  launchId,
  connecteurs,
  reader,
  now,
  pause,
}: {
  db: DatabaseSync;
  launchId: number;
  connecteurs: readonly Connecteur[];
  reader: OfferReader;
  now: () => Date;
  pause: () => Promise<void>;
}): Promise<RunReport[]> {
  const searches = openSearchStore(db);
  const annonces = openAnnonceStore(db);
  const runs = openSearchRunStore(db);

  const plateformeIds = new Map(
    annonces
      .plateformes()
      .map((plateforme) => [plateforme.name, plateforme.id]),
  );
  /** The Plateformes that refused a request in this run, and why. */
  const refused = new Map<string, string>();
  /** Whether a Plateforme was already asked something: then wait before asking again. */
  const asked = new Set<string>();
  const request = async <T>(plateforme: string, ask: () => Promise<T>) => {
    if (asked.has(plateforme)) await pause();
    asked.add(plateforme);
    return ask();
  };

  const reports: RunReport[] = [];
  for (const search of searches.list().filter((row) => !row.paused)) {
    for (const { name } of search.plateformes) {
      const connecteur = connecteurs.find((one) => one.plateforme === name);
      const plateformeId = plateformeIds.get(name);
      if (!connecteur || plateformeId === undefined) continue;
      /** An excerpt silent on its Mode de travail is kept (ADR 0014). */
      const excerpt = { excerptOnly: connecteur.excerptOnly === true };
      const startedAt = now().toISOString();
      /** What the readings of this run cost, once it read an offer. */
      let cost: RunCost | undefined;
      const report: RunReport = {
        search: search.name,
        plateforme: name,
        seen: 0,
        created: 0,
        rejected: 0,
      };

      /**
       * Reads an offer new to this Plateforme; `false` to read no more of it for this
       * Profil: the Plateforme refuses, or no LLM can read the offers.
       */
      const read = async (card: Card): Promise<boolean> => {
        const at = now().toISOString();
        const detailed = connecteur.detailRequest
          ? await request(name, () => connecteur.detail(card))
          : await connecteur.detail(card);
        if (!detailed.ok) {
          if (detailed.kind === "refused") {
            refused.set(name, detailed.reason);
            return false;
          }
          runs.record({ ...seenOf(card), outcome: "detail-failed" }, at);
          return true;
        }
        const { offer } = detailed;
        const rejection = rejectionOf(offer, search.criteria);
        if (rejection === "other-contract" || rejection === "other-work-mode") {
          // Another Profil may want it: not seen yet. Read without a request.
          report.rejected += 1;
          return true;
        }
        if (rejection) {
          runs.record({ ...seenOf(card), outcome: rejection }, at);
          report.rejected += 1;
          return true;
        }
        if (needsReading(offer, search.criteria)) {
          let terms = runs.reading(plateformeId, card.externalId);
          if (!terms) {
            if ("unavailable" in reader) {
              // Every offer would fail the same way: the next Recherche reads them.
              report.error = reader.unavailable;
              return false;
            }
            let result: ReadResult;
            try {
              result = await reader.read(offer);
            } catch (error) {
              runs.record({ ...seenOf(card), outcome: "detail-failed" }, at);
              report.error = `Lecture de l'offre par le LLM : ${messageOf(error)}`;
              return true;
            }
            cost = {
              model: result.model,
              inputTokens: (cost?.inputTokens ?? 0) + result.inputTokens,
              outputTokens: (cost?.outputTokens ?? 0) + result.outputTokens,
            };
            // What the Plateforme says wins over what the text seems to say.
            terms = {
              contracts: offer.contracts ?? result.reading.contracts,
              workModes: offer.workModes ?? result.reading.workModes,
            };
            runs.saveReading(plateformeId, card.externalId, terms, at);
          }
          if (mismatchOf(terms, search.criteria, excerpt)) {
            // Another Profil may want it, as above.
            report.rejected += 1;
            return true;
          }
        }
        // Added by hand before: the same link is never saved twice.
        const known = annonces.withLink(card.url);
        const annonceId =
          known?.id ??
          annonces.insert({
            text: offer.text,
            url: card.url,
            plateforme: name,
            extraction: "page-text",
            title: offer.title,
            ...(offer.company ? { company: offer.company } : {}),
            // No LLM at the import: the keywords are found when a CV is written.
            keywords: [],
            ...(offer.postedAt ? { postedAt: offer.postedAt } : {}),
            ...(offer.deadline ? { deadline: offer.deadline } : {}),
          });
        if (!known) report.created += 1;
        searches.link(annonceId, search.id);
        runs.record({ ...seenOf(card), outcome: "imported", annonceId }, at);
        return true;
      };

      const seenOf = (card: Card) => ({
        plateformeId,
        externalId: card.externalId,
        url: card.url,
      });

      let offset = 0;
      pages: for (let page = 0; page < connecteur.maxPages; page += 1) {
        if (refused.has(name)) break;
        const listed = await request(name, () =>
          connecteur.list(search.criteria, offset),
        );
        if (!listed.ok) {
          if (listed.kind === "refused") refused.set(name, listed.reason);
          else report.error = listed.reason;
          break;
        }
        if (listed.cards.length === 0) break;
        offset += listed.cards.length;
        for (const card of listed.cards) {
          report.seen += 1;
          searches.met(search.id, plateformeId, card.externalId);
          const seen = runs.seen(plateformeId, card.externalId);
          if (seen && seen.outcome !== "detail-failed") {
            // Found by another Recherche too: the Annonce remembers it.
            if (seen.annonceId !== undefined) {
              searches.link(seen.annonceId, search.id);
            }
            continue;
          }
          // Already read, and not for this Profil: no request, no reading (ADR 0013).
          const known = runs.reading(plateformeId, card.externalId);
          if (known && mismatchOf(known, search.criteria, excerpt)) {
            report.rejected += 1;
            continue;
          }
          if (!(await read(card))) break pages;
        }
      }

      const refusal = refused.get(name);
      if (refusal) report.error = refusal;
      runs.addRun({
        launchId,
        startedAt,
        finishedAt: now().toISOString(),
        searchId: search.id,
        plateformeId,
        seen: report.seen,
        created: report.created,
        rejected: report.rejected,
        ...(report.error ? { error: report.error } : {}),
        ...(cost ? { cost } : {}),
      });
      reports.push(report);
    }
  }
  return reports;
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
