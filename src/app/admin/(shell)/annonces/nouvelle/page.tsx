import { annoncesPath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { AnnonceForm } from "@/components/admin/annonce-form";
import { EntryHeader } from "@/components/admin/collection-list";
import { annonceStore } from "@/corpus/annonce-store";
import { providerFromEnv } from "@/generator/provider-from-env";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouvelleAnnonce() {
  await requireSession();
  const choice = providerFromEnv();

  return (
    <div className="space-y-8">
      <EntryHeader
        title="Nouvelle Annonce"
        listPath={annoncesPath}
        listTitle="Annonces"
      />
      <p className="text-muted">
        Collez le texte d'une offre repérée, ou donnez son lien : elle est
        gardée telle quelle, à traiter. Vous déciderez ensuite d'y répondre. Vue
        sur plusieurs Plateformes, ajoutez-la une fois par Plateforme.
      </p>
      <AnnonceForm
        mode="save"
        plateformes={annonceStore()
          .plateformes()
          .map(({ name, domains }) => ({ name, domains }))}
        unavailable={"unavailable" in choice ? choice.unavailable : undefined}
      />
    </div>
  );
}
