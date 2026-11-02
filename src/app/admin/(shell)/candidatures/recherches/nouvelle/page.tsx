import { createSearchAction, findCommunesAction } from "@/admin/search-actions";
import { searchesPath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { EntryHeader } from "@/components/admin/collection-list";
import { pagePadding } from "@/components/admin/frame";
import { SearchForm } from "@/components/admin/search-form";
import { annonceStore } from "@/corpus/annonce-store";
import { hasConnecteur } from "@/search/connectors";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouvelleRecherche() {
  await requireSession();
  const plateformes = annonceStore()
    .plateformes()
    .map(({ id, name }) => ({ id, name, connected: hasConnecteur(name) }));

  return (
    <main className={`max-w-3xl space-y-8 ${pagePadding}`}>
      <EntryHeader
        title="Nouvelle Recherche"
        listPath={searchesPath}
        listTitle="Recherches"
        alwaysBack
      />
      <SearchForm
        action={createSearchAction}
        initial={{
          location: { kind: "commune" },
          maxAge: "day",
          // The Plateformes with a Connecteur, ticked to start with.
          plateformes: plateformes
            .filter((plateforme) => plateforme.connected)
            .map((plateforme) => String(plateforme.id)),
        }}
        plateformes={plateformes}
        findCommunes={findCommunesAction}
      />
    </main>
  );
}
