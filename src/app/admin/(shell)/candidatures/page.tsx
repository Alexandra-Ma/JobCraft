import { KanbanSquare, Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { typeBadges } from "@/admin/candidature-badges";
import { changeStatusAction } from "@/admin/candidature-tracking-actions";
import {
  candidaturesPath,
  kanbanPath,
  listTagParam,
  newCandidaturePath,
} from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { candidatureStatusTones, toRelanceTone } from "@/admin/status-tones";
import { ListStatusMenu } from "@/components/admin/candidature-tracking";
import {
  type Column,
  DataTable,
  orderParam,
  sortOf,
  sortParam,
  sortRows,
} from "@/components/admin/data-table";
import { pagePadding } from "@/components/admin/frame";
import { StatsBand } from "@/components/admin/stats-band";
import {
  filterRows,
  queryParam,
  TableFilters,
  tagCounts,
} from "@/components/admin/table-filters";
import { statsByPeriod } from "@/corpus/candidature-stats";
import {
  type CandidatureStatus,
  candidatureLabel,
  candidatureStatuses,
  candidatureStatusLabels,
  candidatureStore,
  candidatureTypeLabels,
  daysWithoutNews,
  isToRelance,
  type LastEvent,
  parisToday,
  type TrackedCandidature,
  undoDelay,
} from "@/corpus/candidature-store";
import { settingsStore } from "@/corpus/settings-store";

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

/** The badge of a Candidature to follow up (ticket 09). */
const toRelanceBadge = "à relancer";

/** Every status, offered by the menu of each row. */
const statusOptions = candidatureStatuses.map((status) => ({
  value: status,
  label: candidatureStatusLabels[status],
}));

const statusLabel = (status: string | undefined) =>
  candidatureStatuses.find((known) => known === status);

/** What the last event of the Journal was, in a word or two. */
function actionOf(event: LastEvent): string {
  switch (event.type) {
    case "created":
      return "création";
    case "imported":
      return "import";
    case "relance":
      return "relance";
    case "cv-attached":
      return "CV joint";
    case "cv-changed":
      return "CV changé";
    case "status": {
      const status = statusLabel(event.to);
      return status ? candidatureStatusLabels[status] : "statut";
    }
    default:
      return event.type;
  }
}

type Row = TrackedCandidature & {
  label: string;
  last?: LastEvent;
  waiting?: number;
  tags: string[];
};

const statusRank = (status: CandidatureStatus) =>
  candidatureStatuses.indexOf(status);

const columns: Column<Row>[] = [
  {
    col: "status",
    label: "Statut",
    sortValue: (row) => statusRank(row.status),
    cell: (row) => (
      <ListStatusMenu
        action={changeStatusAction.bind(null, row.id)}
        current={row.status}
        statuses={statusOptions}
        label={row.label}
        undoMs={undoDelay}
      />
    ),
  },
  {
    col: "title",
    label: "Candidature",
    wrap: true,
    sortValue: (row) => row.label,
    cell: (row) => (
      <Link
        href={`${candidaturesPath}/${row.id}`}
        className="font-semibold text-accent underline-offset-2 hover:underline"
      >
        {row.label}
      </Link>
    ),
  },
  {
    col: "type",
    label: "Type",
    sortValue: (row) => candidatureTypeLabels[row.type],
    cell: (row) => typeBadges[row.type],
  },
  {
    col: "created",
    label: "Créée le",
    sortValue: (row) => row.createdAt,
    cell: (row) => dayOf(row.createdAt),
  },
  {
    col: "sent",
    label: "Envoyée le",
    sortValue: (row) => row.sentAt,
    cell: (row) => (row.sentAt ? dayOf(row.sentAt) : "–"),
  },
  {
    col: "last",
    label: "Dernière action",
    sortValue: (row) => row.last?.declaredAt,
    cell: (row) =>
      row.last ? `${actionOf(row.last)} · ${dayOf(row.last.declaredAt)}` : "–",
  },
  {
    col: "silence",
    label: "Sans nouvelle",
    sortValue: (row) => row.waiting,
    cell: (row) =>
      row.waiting === undefined ? (
        "–"
      ) : (
        <span
          className={
            row.tags.includes(toRelanceBadge)
              ? "font-semibold text-error"
              : undefined
          }
        >
          {row.waiting}&nbsp;j
          {row.tags.includes(toRelanceBadge) ? " · à relancer" : ""}
        </span>
      ),
  },
  {
    col: "cv",
    label: "CV",
    wrap: true,
    sortValue: (row) => row.cv?.name,
    cell: (row) => row.cv?.name ?? "Sans CV",
  },
];

/**
 * The Candidatures as a table (2026-11-01): the statistics, the filters, then a row
 * each, sorted by a click on a heading; a row's status changes in place.
 */
export default async function Candidatures({
  searchParams,
}: PageProps<"/admin/candidatures">) {
  await requireSession();
  const params = await searchParams;
  const store = candidatureStore();
  const { relanceThreshold } = settingsStore().read();
  const lasts = store.lastEvents();
  const all: Row[] = store.tracked().map((candidature) => {
    const waiting = daysWithoutNews(candidature);
    const last = lasts.get(candidature.id);
    return {
      ...candidature,
      label: candidatureLabel(candidature),
      ...(last ? { last } : {}),
      ...(waiting === undefined ? {} : { waiting }),
      tags: [
        candidatureStatusLabels[candidature.status],
        typeBadges[candidature.type],
        ...(isToRelance(candidature, relanceThreshold) ? [toRelanceBadge] : []),
      ],
    };
  });
  const tag = params[listTagParam];
  const query = params[queryParam];
  const shown = filterRows(all, {
    ...(typeof tag === "string" ? { tag } : {}),
    ...(typeof query === "string" ? { query } : {}),
    tagsOf: (row) => row.tags,
    textOf: (row) =>
      [row.label, row.cv?.name, ...row.tags, row.notes].join(" "),
  });
  const sort = sortOf(params, columns, { col: "last", order: "desc" });
  const hrefOf = (next: { col: string; order: string }) => {
    const query = new URLSearchParams(
      Object.entries(params).flatMap(([name, value]): [string, string][] =>
        typeof value === "string" ? [[name, value]] : [],
      ),
    );
    query.set(sortParam, next.col);
    query.set(orderParam, next.order);
    return `${candidaturesPath}?${query}`;
  };

  return (
    <main className={`space-y-6 ${pagePadding}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">
          Candidatures{" "}
          <span className="font-medium text-muted">{all.length}</span>
        </h1>
        <div className="flex flex-wrap gap-2">
          <Link
            href={kanbanPath}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-surface px-3 font-semibold text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:text-accent hover:shadow-[0_0_0_1px_var(--accent)]"
          >
            <KanbanSquare aria-hidden="true" size={16} strokeWidth={2} />
            Voir le Kanban
          </Link>
          <Link
            href={newCandidaturePath}
            aria-label="Ajouter une Candidature"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-surface px-3 font-semibold text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:text-accent hover:shadow-[0_0_0_1px_var(--accent)]"
          >
            <Plus aria-hidden="true" size={16} strokeWidth={2} />
            Ajouter
          </Link>
        </div>
      </div>
      {/* It reads the period in the address: rendered on the client only. */}
      <Suspense fallback={null}>
        <StatsBand stats={statsByPeriod(store.statsEvents(), parisToday())} />
      </Suspense>
      <TableFilters
        label="Rechercher une Candidature"
        path={candidaturesPath}
        params={params}
        tags={tagCounts(all, (row) => row.tags)}
        shownByDefault={all.length}
        toneOf={(tag) =>
          tag === toRelanceBadge
            ? toRelanceTone
            : candidatureStatuses
                .filter((status) => candidatureStatusLabels[status] === tag)
                .map((status) => candidatureStatusTones[status])[0]
        }
      />
      <DataTable
        caption="Les Candidatures"
        columns={columns}
        rows={sortRows(shown, columns, sort)}
        rowKey={(row) => String(row.id)}
        sort={sort}
        hrefOf={hrefOf}
        empty={
          all.length === 0
            ? "Aucune Candidature pour l'instant. Elles naissent des Annonces, ou d'« Ajouter »."
            : "Aucune Candidature ne correspond."
        }
      />
    </main>
  );
}
