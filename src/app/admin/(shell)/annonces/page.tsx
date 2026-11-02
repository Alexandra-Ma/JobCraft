import { Plus } from "lucide-react";
import Link from "next/link";
import {
  annoncesPath,
  candidaturesPath,
  listTagParam,
  newAnnoncePath,
  originParam,
  periodParam,
} from "@/admin/sections";
import { requireSession } from "@/admin/session";
import {
  annonceStatusTones,
  candidatureStatusTones,
} from "@/admin/status-tones";
import { AnnonceStatsBand } from "@/components/admin/annonce-stats-band";
import {
  type Column,
  DataTable,
  orderParam,
  sortOf,
  sortParam,
  sortRows,
} from "@/components/admin/data-table";
import { pagePadding } from "@/components/admin/frame";
import {
  type OriginChoice,
  OriginFilter,
} from "@/components/admin/origin-filter";
import { StatusBadge } from "@/components/admin/status-badge";
import {
  filterRows,
  queryParam,
  TableFilters,
  tagCounts,
} from "@/components/admin/table-filters";
import { annonceStatsFor } from "@/corpus/annonce-stats";
import {
  type AnnonceRow,
  annonceStatuses,
  annonceStatusLabels,
  annonceStore,
  deadStatuses,
} from "@/corpus/annonce-store";
import { statsPeriods } from "@/corpus/candidature-stats";
import {
  type CandidatureRow,
  candidatureStatusLabels,
  candidatureStore,
  parisToday,
} from "@/corpus/candidature-store";
import { searchStore } from "@/corpus/search-store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const day = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Paris",
});

/** A declared date, `YYYY-MM-DD`, or an instant, as a day in Paris. */
const dayOf = (date: string) =>
  day.format(new Date(date.length === 10 ? `${date}T12:00:00` : date));

type Row = AnnonceRow & {
  candidature?: CandidatureRow;
  tags: string[];
  /** The Recherches that found it; none for an Annonce added by hand. */
  searchIds: number[];
};

const columns: Column<Row>[] = [
  {
    col: "status",
    label: "Statut",
    sortValue: (row) => annonceStatuses.indexOf(row.status),
    cell: (row) => (
      <StatusBadge tone={annonceStatusTones[row.status]}>
        {annonceStatusLabels[row.status]}
      </StatusBadge>
    ),
  },
  {
    col: "title",
    label: "Annonce",
    wrap: true,
    sortValue: (row) => row.annonce.title,
    cell: (row) => (
      <Link
        href={`${annoncesPath}/${row.id}`}
        className="font-semibold text-accent underline-offset-2 hover:underline"
      >
        {row.annonce.title}
      </Link>
    ),
  },
  {
    col: "company",
    label: "Entreprise",
    wrap: true,
    sortValue: (row) => row.annonce.company,
    cell: (row) => row.annonce.company ?? "–",
  },
  {
    col: "plateforme",
    label: "Plateforme",
    sortValue: (row) => row.annonce.plateforme,
    cell: (row) => row.annonce.plateforme ?? "–",
  },
  {
    col: "created",
    label: "Ajoutée le",
    sortValue: (row) => row.createdAt,
    cell: (row) => dayOf(row.createdAt),
  },
  {
    col: "posted",
    label: "Date de l'offre",
    sortValue: (row) => row.annonce.postedAt,
    cell: (row) => (row.annonce.postedAt ? dayOf(row.annonce.postedAt) : "–"),
  },
  {
    col: "deadline",
    label: "Date limite",
    // Without one, last whatever the order (`sortRows`).
    sortValue: (row) => row.annonce.deadline,
    cell: (row) => (row.annonce.deadline ? dayOf(row.annonce.deadline) : "–"),
  },
  {
    col: "cv",
    label: "CV",
    sortValue: (row) => row.cvs.length,
    cell: (row) => row.cvs.length,
  },
  {
    col: "candidature",
    label: "Candidature",
    sortValue: (row) =>
      row.candidature
        ? candidatureStatusLabels[row.candidature.status]
        : undefined,
    cell: (row) =>
      row.candidature ? (
        <Link
          href={`${candidaturesPath}/${row.candidature.id}`}
          className="no-underline hover:opacity-80"
        >
          <StatusBadge tone={candidatureStatusTones[row.candidature.status]}>
            {candidatureStatusLabels[row.candidature.status]}
          </StatusBadge>
        </Link>
      ) : (
        "–"
      ),
  },
];

/** The default view: the Annonces still alive, those not kept or expired on request. */
const defaultView = {
  label: "En cours",
  hiddenTags: deadStatuses.map((status) => annonceStatusLabels[status]),
};

/**
 * The Annonces as a table (2026-11-01): what became of those added in the period,
 * the filters, then a row each, the last added first; sorted by a click on a heading.
 */
export default async function Annonces({
  searchParams,
}: PageProps<"/admin/annonces">) {
  await requireSession();
  const params = await searchParams;
  const candidatures = new Map(
    candidatureStore()
      .list()
      .map((candidature) => [candidature.id, candidature]),
  );
  const annonces = annonceStore().list();
  const searches = searchStore();
  const foundBy = Map.groupBy(searches.foundBy(), (link) => link.annonceId);
  const all: Row[] = annonces.map((row) => {
    const candidature =
      row.candidatureId === undefined
        ? undefined
        : candidatures.get(row.candidatureId);
    return {
      ...row,
      ...(candidature ? { candidature } : {}),
      tags: [annonceStatusLabels[row.status]],
      searchIds: (foundBy.get(row.id) ?? []).map((link) => link.searchId),
    };
  });
  // Where they come from, before the badges: the badges count the Annonces of the origin.
  const origin = params[originParam];
  const fromOrigin = (row: Row, value: string | undefined) =>
    value === undefined ||
    (value === "manual"
      ? row.searchIds.length === 0
      : value === "searches"
        ? row.searchIds.length > 0
        : row.searchIds.includes(Number(value)));
  const originChoices: OriginChoice[] = [
    { label: "Toutes origines", count: all.length },
    {
      value: "manual",
      label: "Ajoutées à la main",
      count: all.filter((row) => fromOrigin(row, "manual")).length,
    },
    {
      value: "searches",
      label: "Par une Recherche",
      count: all.filter((row) => fromOrigin(row, "searches")).length,
    },
    ...searches
      .all()
      .map((search) => ({
        value: String(search.id),
        label: search.archivedAt ? `${search.name} (archivée)` : search.name,
        count: all.filter((row) => row.searchIds.includes(search.id)).length,
      }))
      .filter((choice) => choice.count > 0),
  ];
  const ofOrigin = all.filter((row) =>
    fromOrigin(row, typeof origin === "string" ? origin : undefined),
  );
  const tag = params[listTagParam];
  const query = params[queryParam];
  const tagsOf = (row: Row) => row.tags;
  const shown = filterRows(ofOrigin, {
    ...(typeof tag === "string" ? { tag } : {}),
    ...(typeof query === "string" ? { query } : {}),
    tagsOf,
    textOf: (row) =>
      [
        row.annonce.title,
        row.annonce.company,
        row.annonce.plateforme,
        ...row.tags,
      ].join(" "),
    defaultView,
  });
  const sort = sortOf(params, columns, { col: "created", order: "desc" });
  const kept = Object.entries(params).flatMap(
    ([name, value]): [string, string][] =>
      typeof value === "string" ? [[name, value]] : [],
  );
  const hrefWith = (changes: Record<string, string>) => {
    const next = new URLSearchParams(kept);
    for (const [name, value] of Object.entries(changes)) next.set(name, value);
    return `${annoncesPath}?${next}`;
  };
  const period =
    statsPeriods.find((choice) => choice === params[periodParam]) ?? "week";
  const today = parisToday();
  const stats = annonceStatsFor(
    annonces.map((row) => ({
      addedOn: parisToday(new Date(row.createdAt)),
      status: row.status,
      ...(row.annonce.plateforme ? { plateforme: row.annonce.plateforme } : {}),
    })),
    period,
    today,
  );

  return (
    <main className={`space-y-6 ${pagePadding}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">
          Annonces <span className="font-medium text-muted">{all.length}</span>
        </h1>
        <Link
          href={newAnnoncePath}
          aria-label="Ajouter une Annonce"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-surface px-3 font-semibold text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:text-accent hover:shadow-[0_0_0_1px_var(--accent)]"
        >
          <Plus aria-hidden="true" size={16} strokeWidth={2} />
          Ajouter
        </Link>
      </div>
      <AnnonceStatsBand
        stats={stats}
        period={period}
        hrefOf={(choice) => hrefWith({ [periodParam]: choice })}
      />
      <TableFilters
        label="Rechercher une Annonce"
        path={annoncesPath}
        params={params}
        tags={tagCounts(ofOrigin, tagsOf)}
        shownByDefault={
          filterRows(ofOrigin, { tagsOf, textOf: () => "", defaultView }).length
        }
        defaultView={defaultView}
        toneOf={(tag) =>
          annonceStatuses
            .filter((status) => annonceStatusLabels[status] === tag)
            .map((status) => annonceStatusTones[status])[0]
        }
      />
      <OriginFilter
        path={annoncesPath}
        params={params}
        choices={originChoices}
      />
      <DataTable
        caption="Les Annonces"
        columns={columns}
        rows={sortRows(shown, columns, sort)}
        rowKey={(row) => String(row.id)}
        sort={sort}
        hrefOf={(next) =>
          hrefWith({ [sortParam]: next.col, [orderParam]: next.order })
        }
        empty={
          all.length === 0
            ? "Aucune Annonce pour l'instant : ajoutez celle que vous venez de repérer."
            : "Aucune Annonce ne correspond."
        }
      />
    </main>
  );
}
