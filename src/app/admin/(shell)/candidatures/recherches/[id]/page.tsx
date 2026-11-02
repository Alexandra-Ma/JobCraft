import { notFound } from "next/navigation";
import {
  deleteSearchAction,
  findCommunesAction,
  updateSearchAction,
} from "@/admin/search-actions";
import { inputOf, searchFormValues } from "@/admin/search-form-values";
import { searchesPath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { EntryHeader } from "@/components/admin/collection-list";
import { DeleteForm } from "@/components/admin/delete-form";
import { pagePadding } from "@/components/admin/frame";
import { SearchForm } from "@/components/admin/search-form";
import { annonceStore } from "@/corpus/annonce-store";
import { searchStore } from "@/corpus/search-store";
import { hasConnecteur } from "@/search/connectors";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

/** A Recherche: its criteria to change, its pause, its deletion (or archiving). */
export default async function Recherche({
  params,
}: PageProps<"/admin/candidatures/recherches/[id]">) {
  await requireSession();
  const { id } = await params;
  const search = /^\d+$/.test(id) ? searchStore().get(Number(id)) : undefined;
  if (!search) notFound();
  const plateformes = annonceStore()
    .plateformes()
    .map(({ id, name }) => ({ id, name, connected: hasConnecteur(name) }));
  const count = search.annonceCount;

  return (
    <main className={`max-w-3xl space-y-8 ${pagePadding}`}>
      <EntryHeader
        title={search.name}
        listPath={searchesPath}
        listTitle="Recherches"
        alwaysBack
      />
      <SearchForm
        action={updateSearchAction.bind(null, search.id)}
        initial={searchFormValues(inputOf(search))}
        plateformes={plateformes}
        findCommunes={findCommunesAction}
      />
      <DeleteForm
        action={deleteSearchAction.bind(null, search.id)}
        name="cette Recherche"
        usages={[]}
        consequence={
          count === 0
            ? "Aucune Annonce n'en vient : elle est supprimée pour de bon."
            : `${count === 1 ? "Une Annonce en vient" : `${count} Annonces en viennent`} : elle disparaît de la liste, mais reste dans les statistiques. Ses Annonces restent.`
        }
      />
    </main>
  );
}
