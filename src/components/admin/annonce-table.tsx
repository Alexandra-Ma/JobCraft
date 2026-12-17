import Link from "next/link";
import {
  annoncesPath,
  candidaturesPath,
  listTagParam,
  originParam,
  periodParam,
} from "@/admin/sections";
import {
  annonceStatusTones,
  candidatureStatusTones,
} from "@/admin/status-tones";
import {
  type AnnonceRow,
  annonceStatuses,
  annonceStatusLabels,
  deadStatuses,
} from "@/corpus/annonce-store";
import {
  type CandidatureRow,
  candidatureStatusLabels,
} from "@/corpus/candidature-store";
import {
  type Column,
  orderParam,
  type Sort,
  sortOf,
  sortParam,
  sortRows,
} from "./data-table";
import { StatusBadge } from "./status-badge";
import { filterRows, queryParam } from "./table-filters";

type Params = Record<string, string | string[] | undefined>;

const day = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Paris",
});

/** A declared date, `YYYY-MM-DD`, or an instant, as a day in Paris. */
const dayOf = (date: string) =>
  day.format(new Date(date.length === 10 ? `${date}T12:00:00` : date));

/** An Annonce as its table shows it. */
export type AnnonceTableRow = AnnonceRow & {
  candidature?: CandidatureRow;
  tags: string[];
  /** The Profils de recherche that found it; none for an Annonce added by hand. */
  searchIds: number[];
};

/** The rows of the table, in the order of the Annonces given. */
export function annonceTableRows(
  annonces: readonly AnnonceRow[],
  candidatures: readonly CandidatureRow[],
  foundBy: readonly { annonceId: number; searchId: number }[],
): AnnonceTableRow[] {
  const byId = new Map(
    candidatures.map((candidature) => [candidature.id, candidature]),
  );
  const finders = Map.groupBy(foundBy, (link) => link.annonceId);
  return annonces.map((row) => {
    const candidature =
      row.candidatureId === undefined ? undefined : byId.get(row.candidatureId);
    return {
      ...row,
      ...(candidature ? { candidature } : {}),
      tags: [annonceStatusLabels[row.status]],
      searchIds: (finders.get(row.id) ?? []).map((link) => link.searchId),
    };
  });
}

/** The parameters of the list a page of an Annonce keeps, to walk it and to go back. */
const listParams = [
  originParam,
  listTagParam,
  queryParam,
  sortParam,
  orderParam,
  periodParam,
];

/**
 * The list as it was shown (its origin, tag, search, sort and period), as the query of
 * an address: empty for the default list, `?…` otherwise.
 */
export function annonceListQuery(params: Params): string {
  const query = new URLSearchParams(
    listParams.flatMap((name): [string, string][] => {
      const value = params[name];
      return typeof value === "string" ? [[name, value]] : [];
    }),
  ).toString();
  return query === "" ? "" : `?${query}`;
}

/**
 * The columns of the table; `listQuery` is the list shown, which the link of a row
 * takes to the page of its Annonce.
 */
export function annonceColumns(listQuery = ""): Column<AnnonceTableRow>[] {
  return [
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
          href={`${annoncesPath}/${row.id}${listQuery}`}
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
}

/** The default view: the Annonces still alive, those not kept or expired on request. */
export const annonceDefaultView = {
  label: "En cours",
  hiddenTags: deadStatuses.map((status) => annonceStatusLabels[status]),
};

export const annonceTagsOf = (row: AnnonceTableRow) => row.tags;

/** Whether an Annonce comes from that origin: by hand, a Profil, any Profil, or any. */
export const fromOrigin = (row: AnnonceTableRow, value: string | undefined) =>
  value === undefined ||
  (value === "manual"
    ? row.searchIds.length === 0
    : value === "searches"
      ? row.searchIds.length > 0
      : row.searchIds.includes(Number(value)));

/**
 * The Annonces a list shows, as its address asks: those of the origin, then those of
 * the tag (or of the default view) that hold the words searched, sorted.
 */
export function shownAnnonces(
  all: readonly AnnonceTableRow[],
  params: Params,
): { ofOrigin: AnnonceTableRow[]; shown: AnnonceTableRow[]; sort: Sort } {
  const origin = params[originParam];
  const ofOrigin = all.filter((row) =>
    fromOrigin(row, typeof origin === "string" ? origin : undefined),
  );
  const tag = params[listTagParam];
  const query = params[queryParam];
  const columns = annonceColumns();
  const sort = sortOf(params, columns, { col: "created", order: "desc" });
  const filtered = filterRows(ofOrigin, {
    ...(typeof tag === "string" ? { tag } : {}),
    ...(typeof query === "string" ? { query } : {}),
    tagsOf: annonceTagsOf,
    textOf: (row) =>
      [
        row.annonce.title,
        row.annonce.company,
        row.annonce.plateforme,
        ...row.tags,
      ].join(" "),
    defaultView: annonceDefaultView,
  });
  return { ofOrigin, shown: sortRows(filtered, columns, sort), sort };
}

/**
 * The Annonces before and after one in the list its address describes. An Annonce the
 * list no longer shows (just set aside, under a filter that hides it) is put back at
 * its rank in the sort: its neighbours are those it had.
 */
export function annonceNeighbours(
  all: readonly AnnonceTableRow[],
  params: Params,
  currentId: number,
): { previous?: AnnonceTableRow; next?: AnnonceTableRow } {
  const { shown, sort } = shownAnnonces(all, params);
  const kept = new Set(shown.map((row) => row.id));
  const walked = kept.has(currentId)
    ? shown
    : sortRows(
        all.filter((row) => kept.has(row.id) || row.id === currentId),
        annonceColumns(),
        sort,
      );
  const index = walked.findIndex((row) => row.id === currentId);
  const previous = index > 0 ? walked[index - 1] : undefined;
  const next = index >= 0 ? walked[index + 1] : undefined;
  return {
    ...(previous ? { previous } : {}),
    ...(next ? { next } : {}),
  };
}
