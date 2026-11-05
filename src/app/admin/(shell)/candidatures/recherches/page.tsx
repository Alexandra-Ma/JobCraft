import { Plus } from "lucide-react";
import Link from "next/link";
import { newSearchPath, searchesPath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import {
  type Column,
  DataTable,
  orderParam,
  sortOf,
  sortParam,
  sortRows,
} from "@/components/admin/data-table";
import { pagePadding } from "@/components/admin/frame";
import { LaunchSearchButton } from "@/components/admin/launch-search-button";
import { SearchJournal } from "@/components/admin/search-journal";
import { StatusBadge } from "@/components/admin/status-badge";
import { annonceStore } from "@/corpus/annonce-store";
import { candidatureStore } from "@/corpus/candidature-store";
import {
  parisDay,
  type SearchRun,
  searchRunStore,
} from "@/corpus/search-run-store";
import { type SearchRow, searchStore } from "@/corpus/search-store";
import { locationLabel } from "@/search/criteria";
import { type SearchStats, searchStats } from "@/search/search-stats";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const shortDay = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/Paris",
});

/** A Recherche, with its runs in the last daily search (none: not run yet). */
type Row = SearchRow & { lastRuns: SearchRun[] };

/** What the last daily search did for a Recherche, all its Plateformes together. */
function lastRunCell(row: Row) {
  const [first] = row.lastRuns;
  if (!first) return <span className="text-muted">pas encore faite</span>;
  const seen = row.lastRuns.reduce((total, run) => total + run.seen, 0);
  const created = row.lastRuns.reduce((total, run) => total + run.created, 0);
  const failed = row.lastRuns.some((run) => run.error);
  return (
    <span className={failed ? "text-error" : undefined}>
      {shortDay.format(new Date(first.startedAt))} : {seen} vue
      {seen > 1 ? "s" : ""}, {created} créée{created > 1 ? "s" : ""}
      {failed ? ", en échec" : ""}
    </span>
  );
}

const columns: Column<Row>[] = [
  {
    col: "name",
    label: "Profil",
    wrap: true,
    sortValue: (row) => row.name,
    cell: (row) => (
      <Link
        href={`${searchesPath}/${row.id}`}
        className="font-semibold text-accent underline-offset-2 hover:underline"
      >
        {row.name}
      </Link>
    ),
  },
  {
    col: "keywords",
    label: "Mots-clés",
    wrap: true,
    sortValue: (row) => row.criteria.keywords,
    cell: (row) => row.criteria.keywords,
  },
  {
    col: "location",
    label: "Lieu",
    wrap: true,
    sortValue: (row) => locationLabel(row.criteria.location),
    cell: (row) => locationLabel(row.criteria.location, row.criteria.radiusKm),
  },
  {
    col: "plateformes",
    label: "Plateformes",
    wrap: true,
    cell: (row) =>
      row.plateformes.map((plateforme) => plateforme.name).join(", ") || "–",
  },
  {
    col: "state",
    label: "État",
    sortValue: (row) => (row.paused ? 1 : 0),
    cell: (row) =>
      row.paused ? (
        <StatusBadge tone="muted">en pause</StatusBadge>
      ) : (
        <StatusBadge tone="success">active</StatusBadge>
      ),
  },
  {
    col: "annonces",
    label: "Annonces",
    sortValue: (row) => row.annonceCount,
    cell: (row) => row.annonceCount,
  },
  {
    col: "last",
    label: "Dernière Recherche",
    sortValue: (row) => row.lastRuns[0]?.startedAt,
    cell: lastRunCell,
  },
];

/** A Recherche and what it brought, in the statistics. */
type StatsRow = { id: number; name: string; stats: SearchStats };

/** The columns of the statistics: in the order of the way to an interview. */
const statsColumns: Column<StatsRow>[] = [
  {
    col: "name",
    label: "Profil",
    wrap: true,
    cell: (row) => row.name,
  },
  { col: "seen", label: "Offres vues", cell: (row) => row.stats.seen },
  { col: "annonces", label: "Annonces", cell: (row) => row.stats.annonces },
  { col: "retained", label: "Retenues", cell: (row) => row.stats.retained },
  { col: "sent", label: "Envoyées", cell: (row) => row.stats.sent },
  {
    col: "interviews",
    label: "Entretiens",
    cell: (row) => row.stats.interviews,
  },
];

/** A table of statistics, by name: it does not sort. */
function StatsTable({ caption, rows }: { caption: string; rows: StatsRow[] }) {
  return (
    <DataTable
      caption={caption}
      columns={statsColumns}
      rows={rows}
      rowKey={(row) => String(row.id)}
      sort={{ col: "name", order: "asc" }}
      hrefOf={() => searchesPath}
      empty="Aucun Profil de recherche."
    />
  );
}

/**
 * The Recherches: each brings the Annonces of its criteria in every morning, from
 * the Plateformes ticked.
 */
export default async function Recherches({
  searchParams,
}: PageProps<"/admin/candidatures/recherches">) {
  await requireSession();
  const params = await searchParams;
  const lastRuns = searchRunStore().lastRuns();
  const searches: Row[] = searchStore()
    .list()
    .map((search) => ({
      ...search,
      lastRuns: lastRuns.filter((run) => run.searchId === search.id),
    }));
  const plateformes = new Map(
    annonceStore()
      .plateformes()
      .map((plateforme) => [plateforme.id, plateforme.name]),
  );
  const failures = [
    ...new Set(
      lastRuns.flatMap((run) =>
        run.error
          ? [
              `${plateformes.get(run.plateformeId) ?? "Une Plateforme"} : ${run.error}`,
            ]
          : [],
      ),
    ),
  ];
  const lastDay = lastRuns[0] ? parisDay(lastRuns[0].startedAt) : undefined;
  const annonces = annonceStore().list();
  const statsData = {
    seenCounts: searchStore().seenCounts(),
    foundBy: searchStore().foundBy(),
    annonceStatuses: new Map(annonces.map((row) => [row.id, row.status])),
    candidatureOf: new Map(
      annonces.flatMap((row) =>
        row.candidatureId === undefined
          ? []
          : [[row.id, row.candidatureId] as const],
      ),
    ),
    events: candidatureStore().statsEvents(),
  };
  const statsOf = (search: SearchRow): StatsRow => ({
    id: search.id,
    name: search.name,
    stats: searchStats(search.id, statsData),
  });
  const archived = searchStore().archived().map(statsOf);
  const sort = sortOf(params, columns, { col: "name", order: "asc" });

  return (
    <main className={`space-y-6 ${pagePadding}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">
          Profils de recherche{" "}
          <span className="font-medium text-muted">{searches.length}</span>
        </h1>
        <div className="flex flex-wrap gap-2">
          <LaunchSearchButton
            running={searchRunStore().runningSince(new Date()) !== undefined}
          />
          <Link
            href={newSearchPath}
            aria-label="Ajouter un Profil de recherche"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-surface px-3 font-semibold text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:text-accent hover:shadow-[0_0_0_1px_var(--accent)]"
          >
            <Plus aria-hidden="true" size={16} strokeWidth={2} />
            Ajouter
          </Link>
        </div>
      </div>
      <p className="max-w-3xl text-muted">
        Chaque matin à 8 h, une Recherche passe sur chaque Profil actif et ses
        Plateformes : les offres nouvelles et encore ouvertes deviennent des
        Annonces à traiter. « Lancer une recherche » en fait une tout de suite.
      </p>
      {failures.length > 0 && lastDay ? (
        <aside
          aria-labelledby="echecs"
          className="space-y-1 rounded-xl bg-surface p-4 shadow-[0_0_0_1px_var(--error)]"
        >
          <h2 id="echecs" className="text-base font-semibold text-error">
            La recherche du {shortDay.format(new Date(`${lastDay}T12:00:00`))} a
            échoué
          </h2>
          {failures.map((failure) => (
            <p key={failure} className="m-0 text-sm">
              {failure}
            </p>
          ))}
          <p className="m-0 text-sm text-muted">
            Elle sera refaite demain matin, ou tout de suite par « Lancer une
            recherche ». Si cela se répète, la Plateforme bloque peut-être les
            requêtes : voir le README.
          </p>
        </aside>
      ) : null}
      <DataTable
        caption="Les Profils de recherche"
        columns={columns}
        rows={sortRows(searches, columns, sort)}
        rowKey={(row) => String(row.id)}
        sort={sort}
        hrefOf={(next) =>
          `${searchesPath}?${new URLSearchParams({ [sortParam]: next.col, [orderParam]: next.order })}`
        }
        empty="Aucun Profil de recherche pour l'instant : ajoutez le premier pour recevoir des Annonces chaque matin."
      />
      <SearchJournal entries={searchRunStore().journal(new Date())} />
      {searches.length + archived.length > 0 ? (
        <section aria-labelledby="statistiques" className="space-y-3">
          <h2 id="statistiques" className="text-lg font-semibold">
            Statistiques
          </h2>
          <p className="max-w-3xl text-sm text-muted">
            Depuis la création de chaque Profil : les offres rencontrées, les
            Annonces trouvées (une Annonce trouvée par deux Profils compte pour
            chacun), celles retenues, leurs Candidatures envoyées et celles qui
            ont obtenu un entretien.
          </p>
          <StatsTable
            caption="Statistiques par Profil de recherche"
            rows={searches
              .toSorted((a, b) => a.name.localeCompare(b.name, "fr"))
              .map(statsOf)}
          />
          {archived.length > 0 ? (
            <details className="space-y-3">
              <summary className="min-h-11 cursor-pointer py-2 font-medium">
                Profils archivés ({archived.length})
              </summary>
              <StatsTable
                caption="Statistiques des Profils archivés"
                rows={archived}
              />
            </details>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
