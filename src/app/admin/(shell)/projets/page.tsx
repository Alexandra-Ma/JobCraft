import { type ProjectRow, projectRows } from "@/admin/corpus-state";
import { listTagParam } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { listPaths } from "@/admin/usages";
import {
  type Column,
  DataTable,
  sortHrefOf,
  sortRows,
} from "@/components/admin/data-table";
import { EntryName, ListPage } from "@/components/admin/list-page";
import { inSiteOrder } from "@/components/admin/order-column";
import {
  filterRows,
  queryParam,
  TableFilters,
  tagCounts,
} from "@/components/admin/table-filters";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const path = listPaths.projects;

const columns: Column<ProjectRow>[] = [
  {
    col: "title",
    label: "Projet",
    wrap: true,
    sortValue: (row) => row.title,
    cell: (row) => (
      <EntryName
        href={`${path}/${row.id}`}
        label={row.title}
        badges={row.tags}
      />
    ),
  },
  {
    col: "status",
    label: "Statut",
    sortValue: (row) => row.status,
    cell: (row) => row.status,
  },
  {
    col: "skills",
    label: "Compétences",
    sortValue: (row) => row.skills,
    cell: (row) => row.skills,
  },
];

/**
 * The Projects as a table (2026-11-04), in their order on the site by default, which
 * the arrows of the column « Ordre » change.
 */
export default async function Projets({
  searchParams,
}: PageProps<"/admin/projets">) {
  await requireSession();
  const params = await searchParams;
  const all = projectRows(corpusStore().readComplete());
  const tag = params[listTagParam];
  const query = params[queryParam];
  const shown = filterRows(all, {
    ...(typeof tag === "string" ? { tag } : {}),
    ...(typeof query === "string" ? { query } : {}),
    tagsOf: (row) => row.tags,
    textOf: (row) => [row.title, row.titleEn].join(" "),
  });
  const table = inSiteOrder("projects", columns, {
    params,
    all: all.length,
    shown: shown.length,
  });

  return (
    <ListPage
      title="Projets"
      count={all.length}
      add={{ href: `${path}/nouveau`, label: "Ajouter un Projet" }}
    >
      <TableFilters
        label="Rechercher un Projet"
        path={path}
        params={params}
        tags={tagCounts(all, (row) => row.tags)}
        shownByDefault={all.length}
      />
      <DataTable
        caption="Les Projets"
        columns={table.columns}
        rows={sortRows(shown, table.columns, table.sort)}
        rowKey={(row) => row.id}
        sort={table.sort}
        hrefOf={sortHrefOf(path, params)}
        empty={
          all.length === 0
            ? "Aucun Projet pour l'instant : « Ajouter » en crée un."
            : "Aucun Projet ne correspond."
        }
      />
    </ListPage>
  );
}
