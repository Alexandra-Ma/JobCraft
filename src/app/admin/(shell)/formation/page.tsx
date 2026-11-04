import { type EducationRow, educationRows } from "@/admin/corpus-state";
import { listTagParam } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { listPaths } from "@/admin/usages";
import {
  type Column,
  DataTable,
  sortHrefOf,
  sortOf,
  sortRows,
} from "@/components/admin/data-table";
import { EntryName, ListPage } from "@/components/admin/list-page";
import {
  filterRows,
  queryParam,
  TableFilters,
  tagCounts,
} from "@/components/admin/table-filters";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const path = listPaths.education;

type Row = EducationRow;

const columns: Column<Row>[] = [
  {
    col: "title",
    label: "Formation",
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
    col: "school",
    label: "École",
    wrap: true,
    sortValue: (row) => row.school,
    cell: (row) => row.school,
  },
  {
    col: "year",
    label: "Année",
    sortValue: (row) => row.year,
    cell: (row) => row.year,
  },
];

/** The Education as a table (2026-11-04), the latest first, as on the site. */
export default async function Formation({
  searchParams,
}: PageProps<"/admin/formation">) {
  await requireSession();
  const params = await searchParams;
  const all = educationRows(corpusStore().readComplete());
  const tag = params[listTagParam];
  const query = params[queryParam];
  const shown = filterRows(all, {
    ...(typeof tag === "string" ? { tag } : {}),
    ...(typeof query === "string" ? { query } : {}),
    tagsOf: (row) => row.tags,
    textOf: (row) => [row.title, row.titleEn, row.school].join(" "),
  });
  const sort = sortOf(params, columns, { col: "year", order: "desc" });

  return (
    <ListPage
      title="Formation"
      count={all.length}
      add={{ href: `${path}/nouvelle`, label: "Ajouter une Formation" }}
    >
      <TableFilters
        label="Rechercher une Formation"
        path={path}
        params={params}
        tags={tagCounts(all, (row) => row.tags)}
        shownByDefault={all.length}
      />
      <DataTable
        caption="La Formation"
        columns={columns}
        rows={sortRows(shown, columns, sort)}
        rowKey={(row) => row.id}
        sort={sort}
        hrefOf={sortHrefOf(path, params)}
        empty={
          all.length === 0
            ? "Aucune Formation pour l'instant : « Ajouter » en crée une."
            : "Aucune Formation ne correspond."
        }
      />
    </ListPage>
  );
}
