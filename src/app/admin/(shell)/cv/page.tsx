import { Plus } from "lucide-react";
import Link from "next/link";
import {
  annoncesPath,
  cvPath,
  listTagParam,
  newCvPath,
} from "@/admin/sections";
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
import {
  filterRows,
  queryParam,
  TableFilters,
  tagCounts,
} from "@/components/admin/table-filters";
import { candidatureStore } from "@/corpus/candidature-store";
import { type CvRow, cvStore } from "@/corpus/cv-store";
import { aimOf } from "@/generator/cv";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const day = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Paris",
});

/** Where a CV stands: its generation while it is not done, then draft or frozen. */
function statusOf(cv: CvRow): string {
  switch (cv.generation) {
    case "running":
      return "génération en cours";
    case "failed":
      return "échec";
    case "cancelled":
      return "annulée";
    case "done":
      return cv.status === "frozen" ? "figé" : "brouillon";
  }
}

/** Where a CV comes from: generated, dropped as a PDF, or a copy of another one. */
function originOf(cv: CvRow): string {
  if (cv.origin === "imported") return "importé";
  return cv.copiedFrom ? `copie de ${cv.copiedFrom.name}` : "généré";
}

type Row = CvRow & {
  statusLabel: string;
  candidatures: number;
  tags: string[];
};

const columns: Column<Row>[] = [
  {
    col: "title",
    label: "CV",
    wrap: true,
    sortValue: (row) => row.name,
    cell: (row) => (
      <Link
        href={`${cvPath}/${row.id}`}
        className="font-semibold text-accent underline-offset-2 hover:underline"
      >
        {row.name}
      </Link>
    ),
  },
  {
    col: "origin",
    label: "Origine",
    wrap: true,
    sortValue: (row) => originOf(row),
    cell: (row) =>
      row.copiedFrom ? (
        <>
          copie de{" "}
          <Link
            href={`${cvPath}/${row.copiedFrom.id}`}
            className="font-medium text-accent"
          >
            {row.copiedFrom.name}
          </Link>
        </>
      ) : (
        originOf(row)
      ),
  },
  {
    col: "source",
    label: "Annonce ou Cible",
    wrap: true,
    sortValue: (row) => (row.source ? aimOf(row.source).title : undefined),
    cell: (row) => {
      if (!row.source) return "–";
      const title = aimOf(row.source).title;
      return row.annonceId !== undefined ? (
        <Link
          href={`${annoncesPath}/${row.annonceId}`}
          className="font-medium text-accent"
        >
          Annonce · {title}
        </Link>
      ) : (
        `${row.source.kind === "annonce" ? "Annonce" : "Cible"} · ${title}`
      );
    },
  },
  {
    col: "status",
    label: "Statut",
    sortValue: (row) => row.statusLabel,
    cell: (row) => row.statusLabel,
  },
  {
    col: "created",
    label: "Créé le",
    sortValue: (row) => row.createdAt,
    cell: (row) => day.format(new Date(row.createdAt)),
  },
  {
    col: "candidatures",
    label: "Candidatures",
    sortValue: (row) => row.candidatures,
    cell: (row) => row.candidatures,
  },
];

/**
 * The CV as a table (2026-11-01), generated and dropped alike: the filters, then a row
 * each, sorted by a click on a heading; a row's name opens its page.
 */
export default async function Cvs({ searchParams }: PageProps<"/admin/cv">) {
  await requireSession();
  const params = await searchParams;
  // The Candidatures each CV was sent with, or is ready for.
  const sentWith = new Map<number, number>();
  for (const candidature of candidatureStore().list()) {
    if (candidature.cv) {
      sentWith.set(
        candidature.cv.id,
        (sentWith.get(candidature.cv.id) ?? 0) + 1,
      );
    }
  }
  const all: Row[] = cvStore()
    .list()
    .map((cv) => {
      const status = statusOf(cv);
      return {
        ...cv,
        statusLabel: status,
        candidatures: sentWith.get(cv.id) ?? 0,
        tags: [status, ...(cv.origin === "imported" ? ["importé"] : [])],
      };
    });
  const tag = params[listTagParam];
  const query = params[queryParam];
  const shown = filterRows(all, {
    ...(typeof tag === "string" ? { tag } : {}),
    ...(typeof query === "string" ? { query } : {}),
    tagsOf: (row) => row.tags,
    textOf: (row) =>
      [
        row.name,
        originOf(row),
        row.source ? aimOf(row.source).title : "",
        ...row.tags,
      ].join(" "),
  });
  const sort = sortOf(params, columns, { col: "created", order: "desc" });
  const hrefOf = (next: { col: string; order: string }) => {
    const query = new URLSearchParams(
      Object.entries(params).flatMap(([name, value]): [string, string][] =>
        typeof value === "string" ? [[name, value]] : [],
      ),
    );
    query.set(sortParam, next.col);
    query.set(orderParam, next.order);
    return `${cvPath}?${query}`;
  };

  return (
    <main className={`space-y-6 ${pagePadding}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">
          CV <span className="font-medium text-muted">{all.length}</span>
        </h1>
        <Link
          href={newCvPath}
          aria-label="Ajouter un CV"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-surface px-3 font-semibold text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:text-accent hover:shadow-[0_0_0_1px_var(--accent)]"
        >
          <Plus aria-hidden="true" size={16} strokeWidth={2} />
          Ajouter
        </Link>
      </div>
      <TableFilters
        label="Rechercher un CV"
        path={cvPath}
        params={params}
        tags={tagCounts(all, (row) => row.tags)}
        shownByDefault={all.length}
      />
      <DataTable
        caption="Les CV"
        columns={columns}
        rows={sortRows(shown, columns, sort)}
        rowKey={(row) => String(row.id)}
        sort={sort}
        hrefOf={hrefOf}
        empty={
          all.length === 0
            ? "Aucun CV pour l'instant : « Ajouter » en génère un, ou en dépose un."
            : "Aucun CV ne correspond."
        }
      />
    </main>
  );
}
