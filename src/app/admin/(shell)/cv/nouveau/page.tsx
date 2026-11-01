import { requireSession } from "@/admin/session";
import { EntryHeader } from "@/components/admin/collection-list";
import { pagePadding } from "@/components/admin/frame";
import { NewCvForm } from "@/components/admin/new-cv-form";
import {
  annonceStatusLabels,
  annonceStore,
  deadStatuses,
} from "@/corpus/annonce-store";
import { cvStore } from "@/corpus/cv-store";
import { providerFromEnv } from "@/generator/provider-from-env";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouveauCv() {
  await requireSession();
  const choice = providerFromEnv();
  // The Annonces still alive, the last added first, as their list shows them.
  const annonces = annonceStore()
    .list()
    // Alive, with a text to write for (not imported from a CSV).
    .filter((row) => !deadStatuses.includes(row.status) && row.archived)
    .map(({ id, annonce, status }) => ({
      id,
      label: [
        annonce.title,
        annonce.company,
        annonce.plateforme,
        annonceStatusLabels[status],
      ]
        .filter(Boolean)
        .join(" · "),
    }));

  // A page of its own (2026-11-01): no list beside it.
  return (
    <main className={`max-w-4xl space-y-8 ${pagePadding}`}>
      <EntryHeader
        title="Nouveau CV"
        listPath="/admin/cv"
        listTitle="CV"
        alwaysBack
      />
      <p className="text-muted">
        Choisissez une Annonce, collez-en une nouvelle, ou décrivez le poste
        visé : le CV est rédigé à partir de votre Corpus, sans rien y ajouter.
        Ce qu'il ne couvre pas apparaît en Écart dans le rapport. Un CV fait
        ailleurs se dépose en PDF.
      </p>
      <NewCvForm
        plateformes={cvStore()
          .plateformes()
          .map(({ name, domains }) => ({ name, domains }))}
        annonces={annonces}
        unavailable={"unavailable" in choice ? choice.unavailable : undefined}
      />
    </main>
  );
}
