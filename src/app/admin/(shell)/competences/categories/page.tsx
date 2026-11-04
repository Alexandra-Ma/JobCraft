import { type CategoryRow, categoryRows } from "@/admin/corpus-state";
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

const path = listPaths.skillCategories;

const columns: Column<CategoryRow>[] = [
  {
    col: "symbol",
    label: "Symbole",
    cell: (row) => row.symbol,
  },
  {
    col: "label",
    label: "Catégorie",
    wrap: true,
    sortValue: (row) => row.title,
    cell: (row) => (
      <EntryName href={`${path}/${row.id}`} label={row.title} badges={[]} />
    ),
  },
  {
    col: "nature",
    label: "Nature",
    sortValue: (row) => row.nature,
    cell: (row) => row.nature,
  },
  {
    col: "skills",
    label: "Compétences",
    sortValue: (row) => row.skills,
    cell: (row) => row.skills,
  },
];

/**
 * The Skill categories as a table (2026-11-04), in their order on the site by default,
 * which the arrows of the column « Ordre » change.
 */
export default async function Categories({
  searchParams,
}: PageProps<"/admin/competences/categories">) {
  await requireSession();
  const params = await searchParams;
  const all = categoryRows(corpusStore().readComplete());
  const tag = params[listTagParam];
  const query = params[queryParam];
  const shown = filterRows(all, {
    ...(typeof tag === "string" ? { tag } : {}),
    ...(typeof query === "string" ? { query } : {}),
    tagsOf: (row) => row.tags,
    textOf: (row) => [row.title, row.titleEn].join(" "),
  });
  const table = inSiteOrder("skillCategories", columns, {
    params,
    all: all.length,
    shown: shown.length,
  });

  return (
    <ListPage
      title="Catégories"
      count={all.length}
      add={{ href: `${path}/nouvelle`, label: "Ajouter une Catégorie" }}
      intro="L'ordre des Compétences de chacune se règle sur sa page."
    >
      <TableFilters
        label="Rechercher une Catégorie"
        path={path}
        params={params}
        tags={tagCounts(all, (row) => row.tags)}
        shownByDefault={all.length}
      />
      <DataTable
        caption="Les Catégories"
        columns={table.columns}
        rows={sortRows(shown, table.columns, table.sort)}
        rowKey={(row) => row.id}
        sort={table.sort}
        hrefOf={sortHrefOf(path, params)}
        empty={
          all.length === 0
            ? "Aucune Catégorie pour l'instant : « Ajouter » en crée une."
            : "Aucune Catégorie ne correspond."
        }
      />
    </ListPage>
  );
}
