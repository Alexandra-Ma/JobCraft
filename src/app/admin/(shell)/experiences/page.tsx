import { type ExperienceRow, experienceRows } from "@/admin/corpus-state";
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

const path = listPaths.experiences;

const columns: Column<ExperienceRow>[] = [
  {
    col: "employer",
    label: "Employeur",
    wrap: true,
    sortValue: (row) => row.employer,
    cell: (row) => (
      <EntryName
        href={`${path}/${row.id}`}
        label={row.employer}
        badges={row.badges}
      />
    ),
  },
  {
    col: "title",
    label: "Poste",
    wrap: true,
    sortValue: (row) => row.title,
    cell: (row) => row.title,
  },
  {
    col: "period",
    label: "Période",
    sortValue: (row) => row.start,
    cell: (row) => `${row.start} → ${row.end ?? "en cours"}`,
  },
  {
    col: "domain",
    label: "Domaine",
    sortValue: (row) => row.domain,
    cell: (row) => row.domain,
  },
  {
    col: "skills",
    label: "Compétences",
    sortValue: (row) => row.skills,
    cell: (row) => row.skills,
  },
];

/** The Experiences as a table (2026-11-04), the latest first, as on the site. */
export default async function Experiences({
  searchParams,
}: PageProps<"/admin/experiences">) {
  await requireSession();
  const params = await searchParams;
  const all = experienceRows(corpusStore().readComplete());
  const tag = params[listTagParam];
  const query = params[queryParam];
  const shown = filterRows(all, {
    ...(typeof tag === "string" ? { tag } : {}),
    ...(typeof query === "string" ? { query } : {}),
    tagsOf: (row) => row.tags,
    textOf: (row) => [row.employer, row.title, row.titleEn].join(" "),
  });
  const sort = sortOf(params, columns, { col: "period", order: "desc" });

  return (
    <ListPage
      title="Expériences"
      count={all.length}
      add={{ href: `${path}/nouvelle`, label: "Ajouter une Expérience" }}
    >
      <TableFilters
        label="Rechercher une Expérience"
        path={path}
        params={params}
        tags={tagCounts(all, (row) => row.tags)}
        shownByDefault={all.length}
      />
      <DataTable
        caption="Les Expériences"
        columns={columns}
        rows={sortRows(shown, columns, sort)}
        rowKey={(row) => row.id}
        sort={sort}
        hrefOf={sortHrefOf(path, params)}
        empty={
          all.length === 0
            ? "Aucune Expérience pour l'instant : « Ajouter » en crée une."
            : "Aucune Expérience ne correspond."
        }
      />
    </ListPage>
  );
}
