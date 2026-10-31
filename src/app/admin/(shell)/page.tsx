import { Download } from "lucide-react";
import Link from "next/link";
import { logout } from "@/admin/actions";
import { corpusState } from "@/admin/corpus-state";
import { corpusSections, settingsPath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { AnnoncesToDealWith } from "@/components/admin/annonces-to-deal-with";
import { Card } from "@/components/admin/card";
import { CorpusState } from "@/components/admin/corpus-state";
import { pagePadding } from "@/components/admin/frame";
import { LatestCvs } from "@/components/admin/latest-cvs";
import { SectionList } from "@/components/admin/section-list";
import { ToRelance } from "@/components/admin/to-relance";
import { WeekStats } from "@/components/admin/week-stats";
import { annonceStore } from "@/corpus/annonce-store";
import { statsFor } from "@/corpus/candidature-stats";
import {
  candidatureStore,
  parisToday,
  toRelance,
} from "@/corpus/candidature-store";
import { cvStore } from "@/corpus/cv-store";
import { settingsStore } from "@/corpus/settings-store";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

/** « Jeudi 29 octobre », in Alexandra's time zone. */
function today() {
  const day = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
  }).format(new Date());
  return day.charAt(0).toUpperCase() + day.slice(1);
}

export default async function AdminHome() {
  // Also makes the page dynamic: the date below is read at request time.
  await requireSession();
  const corpus = corpusStore().readComplete();
  const sections = corpusSections(corpus);
  const firstName = corpus.profile.name.split(" ")[0] ?? corpus.profile.name;
  const { relanceThreshold } = settingsStore().read();

  return (
    <main className={`max-w-6xl space-y-6 ${pagePadding}`}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{today()}</p>
          <h1 className="text-2xl font-bold">Bonjour {firstName}</h1>
        </div>
        {/* On large screens, the sidebar holds these. */}
        <div className="flex flex-wrap gap-2 md:hidden">
          <Link
            href={settingsPath}
            className="inline-flex min-h-11 items-center rounded-full bg-surface px-5 text-sm font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
          >
            Réglages
          </Link>
          <form action={logout}>
            <button
              type="submit"
              className="min-h-11 rounded-full bg-surface px-5 text-sm font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
            >
              Se déconnecter
            </button>
          </form>
        </div>
      </header>
      {/* As in the design: cards side by side as long as each keeps 19rem. */}
      <div className="grid items-start gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr))]">
        <CorpusState {...corpusState(corpus)} />
        <LatestCvs cvs={cvStore().list().slice(0, 3)} />
        <AnnoncesToDealWith
          count={
            annonceStore()
              .list()
              .filter((row) => row.status === "a-traiter").length
          }
        />
        <WeekStats
          stats={statsFor(
            candidatureStore().statsEvents(),
            "semaine",
            parisToday(),
          )}
        />
        <ToRelance
          candidatures={toRelance(
            candidatureStore().tracked(),
            relanceThreshold,
          )}
          threshold={relanceThreshold}
        />
        <Card id="le-corpus" title="Le Corpus">
          <SectionList sections={sections} labelledBy="le-corpus" flush />
        </Card>
        {/* On large screens, the sidebar holds the export. */}
        <Card id="sauvegarde" title="Sauvegarde" className="md:hidden">
          <div className="space-y-3 px-4 py-4">
            <p className="text-sm text-muted">
              Le Corpus complet, public et privé, et les CV avec leurs Annonces,
              Cibles et Journal, dans un fichier JSON. Les images et les
              fichiers des CV n'y sont pas : ils sont dans les sauvegardes
              quotidiennes.
            </p>
            {/* A plain link: the route answers with a file, not a page. */}
            <a
              href="/admin/export"
              download
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
            >
              <Download aria-hidden="true" size={16} strokeWidth={1.8} />
              Exporter le Corpus (JSON)
            </a>
          </div>
        </Card>
      </div>
    </main>
  );
}
