// The daily Recherche « job », run by the site's scheduler from 8 a.m. (ADR 0012): every
// active Profil de recherche on its Plateformes; the new offers still open become
// Annonces à traiter. Exits with 1 when a Plateforme failed, so that the task reports
// it; with 0 when a Recherche is already running (ADR 0011).
import "./load-env.ts";
import { openCorpusStore } from "../src/corpus/store.ts";
import { liveConnecteurs, livePause, liveReader } from "../src/search/live.ts";
import { launchSearch } from "../src/search/run.ts";

const path = process.env.DATABASE_PATH;
if (!path) {
  console.error("DATABASE_PATH n'est pas défini.");
  process.exit(1);
}

const parisTime = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Paris",
});

const store = openCorpusStore(path);
try {
  const outcome = await launchSearch({
    db: store.connection(),
    connecteurs: liveConnecteurs(),
    reader: liveReader(),
    pause: livePause,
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
