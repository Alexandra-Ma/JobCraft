// The daily Recherche « job », run by the Infomaniak scheduled task at 8 a.m.: every
// active Profil de recherche on its Plateformes; the new offers still open become
// Annonces à traiter. Exits with 1 when a Plateforme failed, so that the task reports
// it; with 0 when a Recherche is already running (ADR 0011).
import "./load-env.ts";
import { setTimeout } from "node:timers/promises";
import { openCorpusStore } from "../src/corpus/store.ts";
import { connecteurs } from "../src/search/connectors/index.ts";
import { launchSearch } from "../src/search/run.ts";

const path = process.env.DATABASE_PATH;
if (!path) {
  console.error("DATABASE_PATH n'est pas défini.");
  process.exit(1);
}

/** Headers of an ordinary browser, without cookies: no account is ever used (ADR 0010). */
const headers = {
  "User-Agent":
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
};

const fetchPage = async (url: string) => {
  const response = await fetch(url, {
    headers,
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
  });
  return { status: response.status, body: await response.text() };
};

/** From 2 to 5 seconds between two requests to a Plateforme, as a person would. */
const pause = () => setTimeout(2000 + Math.random() * 3000);

const parisTime = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Paris",
});

const store = openCorpusStore(path);
try {
  const outcome = await launchSearch({
    db: store.connection(),
    connecteurs: connecteurs(fetchPage),
    pause,
    trigger: "job",
  });
  if (!outcome.started) {
    // Not a failure: the Recherche is being done anyway.
    console.log(
      `Une Recherche est déjà en cours depuis ${parisTime.format(new Date(outcome.since))}.`,
    );
  } else {
    if (outcome.reports.length === 0) {
      console.log("Aucun Profil de recherche actif.");
    }
    for (const report of outcome.reports) {
      console.log(
        `${report.search} sur ${report.plateforme} : ${report.seen} offre(s) vue(s), ${report.created} Annonce(s) créée(s), ${report.rejected} écartée(s).${report.error ? ` Erreur : ${report.error}` : ""}`,
      );
    }
    if (outcome.reports.some((report) => report.error)) process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  store.close();
}
