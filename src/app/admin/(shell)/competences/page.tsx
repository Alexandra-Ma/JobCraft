import { Plus } from "lucide-react";
import Link from "next/link";
import { type SkillRow, skillRows } from "@/admin/corpus-state";
import { listTagParam, orphanTag, skillsPath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { toneClasses } from "@/admin/status-tones";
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
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

type Row = SkillRow & { rank: number; tags: string[] };

const columns: Column<Row>[] = [
  {
    col: "name",
    label: "Compétence",
    wrap: true,
    sortValue: (row) => row.label,
    cell: (row) => (
      <>
        <Link
          href={`${skillsPath}/${row.id}`}
          className="font-semibold text-accent underline-offset-2 hover:underline"
        >
          {row.label}
        </Link>
        {row.private ? <span className="text-muted"> (privée)</span> : null}
      </>
    ),
  },
  {
    col: "category",
    label: "Catégorie",
    // The order of the site: the categories in theirs, not alphabetically.
    sortValue: (row) => row.rank,
    cell: (row) => row.category,
  },
  {
    col: "usages",
    label: "Utilisations",
    sortValue: (row) => row.usages,
    cell: (row) => (
      <span className="inline-flex items-center gap-2">
        {row.usages}
        {row.orphan ? (
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${toneClasses.warning}`}
          >
            {orphanTag}
          </span>
        ) : null}
      </span>
    ),
  },
];

/**
 * The Skills as a table (2026-11-02), in the order of the site by default: how many
 * Experiences and Projects cite each, the orphans set off. Their order on the site is
 * set on the page of their Category.
 */
export default async function Competences({
  searchParams,
}: PageProps<"/admin/competences">) {
  await requireSession();
  const params = await searchParams;
  const all: Row[] = skillRows(corpusStore().readComplete()).map(
    (row, rank) => ({ ...row, rank, tags: row.orphan ? [orphanTag] : [] }),
  );
  const tag = params[listTagParam];
  const query = params[queryParam];
  const shown = filterRows(all, {
    ...(typeof tag === "string" ? { tag } : {}),
    ...(typeof query === "string" ? { query } : {}),
    tagsOf: (row) => row.tags,
    textOf: (row) => [row.label, row.labelEn ?? ""].join(" "),
  });
  const sort = sortOf(params, columns, { col: "category", order: "asc" });
  const hrefOf = (next: { col: string; order: string }) => {
    const query = new URLSearchParams(
      Object.entries(params).flatMap(([name, value]): [string, string][] =>
        typeof value === "string" ? [[name, value]] : [],
      ),
    );
    query.set(sortParam, next.col);
    query.set(orderParam, next.order);
    return `${skillsPath}?${query}`;
  };

  return (
    <main className={`space-y-6 ${pagePadding}`}>
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">
            Compétences{" "}
            <span className="font-medium text-muted">{all.length}</span>
          </h1>
          <Link
            href={`${skillsPath}/nouvelle`}
            aria-label="Ajouter une Compétence"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-surface px-3 font-semibold text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:text-accent hover:shadow-[0_0_0_1px_var(--accent)]"
          >
            <Plus aria-hidden="true" size={16} strokeWidth={2} />
            Ajouter
          </Link>
        </div>
        <p className="m-0 text-muted">
          Leur ordre sur le site se règle sur la page de leur{" "}
          <Link
            href={`${skillsPath}/categories`}
            className="text-accent underline underline-offset-2"
          >
            Catégorie
          </Link>
          .
        </p>
      </div>
      <TableFilters
        label="Rechercher une Compétence"
        path={skillsPath}
        params={params}
        tags={tagCounts(all, (row) => row.tags)}
        shownByDefault={all.length}
        toneOf={(name) => (name === orphanTag ? "warning" : undefined)}
      />
      <DataTable
        caption="Les Compétences"
        columns={columns}
        rows={sortRows(shown, columns, sort)}
        rowKey={(row) => row.id}
        sort={sort}
        hrefOf={hrefOf}
        empty={
          all.length === 0
            ? "Aucune Compétence pour l'instant : « Ajouter » en crée une."
            : "Aucune Compétence ne correspond."
        }
      />
    </main>
  );
}
