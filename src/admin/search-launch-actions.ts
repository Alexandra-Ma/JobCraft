"use server";

import { after } from "next/server";
import { type JournalEntry, searchRunStore } from "@/corpus/search-run-store";
import { corpusStore } from "@/corpus/store";
import { liveConnecteurs, livePause, liveReader } from "@/search/live";
import { runSearches } from "@/search/run";
import { requireSession } from "./session";

const parisTime = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Paris",
});

/** A Recherche asked for from the Backoffice: running now, or why not. */
export type LaunchAnswer =
  | { started: true }
  | { started: false; message: string };

/**
 * Starts a Recherche « manuelle », run after the response in the site's process
 * (ADR 0011): the page follows it. Refused while another one runs.
 */
export async function launchSearchAction(): Promise<LaunchAnswer> {
  await requireSession();
  const start = searchRunStore().startLaunch("manual", new Date());
  if (!start.started) {
    return {
      started: false,
      message: `Une Recherche est déjà en cours depuis ${parisTime.format(new Date(start.since))}.`,
    };
  }
  after(async () => {
    try {
      await runSearches({
        db: corpusStore().connection(),
        launchId: start.launchId,
        connecteurs: liveConnecteurs(),
        reader: liveReader(),
        pause: livePause,
      });
    } catch (error) {
      // Ended anyway by `runSearches`: the Journal shows it, the log says why.
      console.error("La Recherche manuelle a échoué :", error);
    }
  });
  return { started: true };
}

/** Whether a Recherche runs, and the latest one, as the Journal tells it. */
export type SearchProgress = { running: boolean; latest?: JournalEntry };

export async function searchProgressAction(): Promise<SearchProgress> {
  await requireSession();
  const [latest] = searchRunStore().journal(new Date());
  return {
    running: latest?.state === "running",
    ...(latest ? { latest } : {}),
  };
}
