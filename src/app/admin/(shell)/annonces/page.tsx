import { annoncesPath, newAnnoncePath, periodParam } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { annonceStatusTones } from "@/admin/status-tones";
import { AnnonceStatsBand } from "@/components/admin/annonce-stats-band";
import {
  annonceColumns,
  annonceDefaultView,
  annonceListQuery,
  annonceTableRows,
  annonceTagsOf,
  fromOrigin,
  shownAnnonces,
} from "@/components/admin/annonce-table";
import { DataTable, hrefWith, sortHrefOf } from "@/components/admin/data-table";
import { ListPage } from "@/components/admin/list-page";
import {
  type OriginChoice,
  OriginFilter,
} from "@/components/admin/origin-filter";
import {
  filterRows,
  TableFilters,
  tagCounts,
} from "@/components/admin/table-filters";
import { annonceStatsFor } from "@/corpus/annonce-stats";
import {
  annonceStatuses,
  annonceStatusLabels,
  annonceStore,
} from "@/corpus/annonce-store";
import { statsPeriods } from "@/corpus/candidature-stats";
import { candidatureStore, parisToday } from "@/corpus/candidature-store";
import { searchStore } from "@/corpus/search-store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

/**
 * The Annonces as a table (2026-11-01): what became of those added in the period,
 * the filters, then a row each, the last added first; sorted by a click on a heading.
 */
export default async function Annonces({
  searchParams,
}: PageProps<"/admin/annonces">) {
  await requireSession();
  const params = await searchParams;
  const annonces = annonceStore().list();
  const searches = searchStore();
  const all = annonceTableRows(
    annonces,
    candidatureStore().list(),
    searches.foundBy(),
  );
  // Where they come from, before the badges: the badges count the Annonces of the origin.
  const originChoices: OriginChoice[] = [
    { label: "Toutes origines", count: all.length },
    {
      value: "manual",
      label: "Ajoutées à la main",
      count: all.filter((row) => fromOrigin(row, "manual")).length,
    },
    {
      value: "searches",
      label: "Par un Profil de recherche",
      count: all.filter((row) => fromOrigin(row, "searches")).length,
    },
    ...searches
      .all()
      .map((search) => ({
        value: String(search.id),
        label: search.archivedAt ? `${search.name} (archivé)` : search.name,
        count: all.filter((row) => row.searchIds.includes(search.id)).length,
      }))
      .filter((choice) => choice.count > 0),
  ];
  const { ofOrigin, shown, sort } = shownAnnonces(all, params);
  // The link of a row takes the list shown to the page of its Annonce.
  const columns = annonceColumns(annonceListQuery(params));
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
    <ListPage
      title="Annonces"
      count={all.length}
      add={{ href: newAnnoncePath, label: "Ajouter une Annonce" }}
    >
      <AnnonceStatsBand
        stats={stats}
        period={period}
        hrefOf={(choice) =>
          hrefWith(annoncesPath, params, { [periodParam]: choice })
        }
      />
      <TableFilters
        label="Rechercher une Annonce"
        path={annoncesPath}
        params={params}
        tags={tagCounts(ofOrigin, annonceTagsOf)}
        shownByDefault={
          filterRows(ofOrigin, {
            tagsOf: annonceTagsOf,
            textOf: () => "",
            defaultView: annonceDefaultView,
          }).length
        }
        defaultView={annonceDefaultView}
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
        rows={shown}
        rowKey={(row) => String(row.id)}
        sort={sort}
        hrefOf={sortHrefOf(annoncesPath, params)}
        empty={
          all.length === 0
            ? "Aucune Annonce pour l'instant : ajoutez celle que vous venez de repérer."
            : "Aucune Annonce ne correspond."
        }
      />
    </ListPage>
  );
}
