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
import { StatusBadge } from "@/components/admin/status-badge";
import { type SearchRow, searchStore } from "@/corpus/search-store";
import { locationLabel } from "@/search/criteria";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const columns: Column<SearchRow>[] = [
  {
    col: "name",
    label: "Recherche",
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
];

/**
 * The Recherches: each brings the Annonces of its criteria in every morning, from
 * the Plateformes ticked.
 */
export default async function Recherches({
  searchParams,
}: PageProps<"/admin/candidatures/recherches">) {
  await requireSession();
  const params = await searchParams;
  const searches = searchStore().list();
  const sort = sortOf(params, columns, { col: "name", order: "asc" });

  return (
    <main className={`space-y-6 ${pagePadding}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">
          Recherches{" "}
          <span className="font-medium text-muted">{searches.length}</span>
        </h1>
        <Link
          href={newSearchPath}
          aria-label="Ajouter une Recherche"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-surface px-3 font-semibold text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:text-accent hover:shadow-[0_0_0_1px_var(--accent)]"
        >
          <Plus aria-hidden="true" size={16} strokeWidth={2} />
          Ajouter
        </Link>
      </div>
      <p className="max-w-3xl text-muted">
        Chaque matin à 8 h, chaque Recherche active est faite sur ses
        Plateformes : les offres nouvelles et encore ouvertes deviennent des
        Annonces à traiter.
      </p>
      <DataTable
        caption="Les Recherches"
        columns={columns}
        rows={sortRows(searches, columns, sort)}
        rowKey={(row) => String(row.id)}
        sort={sort}
        hrefOf={(next) =>
          `${searchesPath}?${new URLSearchParams({ [sortParam]: next.col, [orderParam]: next.order })}`
        }
        empty="Aucune Recherche pour l'instant : ajoutez la première pour recevoir des Annonces chaque matin."
      />
    </main>
  );
}
