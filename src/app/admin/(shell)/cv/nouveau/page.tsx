import { requireSession } from "@/admin/session";
import { EntryHeader } from "@/components/admin/collection-list";
import { NewCvForm } from "@/components/admin/new-cv-form";
import { cvStore } from "@/corpus/cv-store";
import { providerFromEnv } from "@/generator/provider-from-env";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouveauCv() {
  await requireSession();
  const choice = providerFromEnv();

  return (
    <div className="space-y-8">
      <EntryHeader title="Nouveau CV" listPath="/admin/cv" listTitle="CV" />
      <p className="text-muted">
        Collez une Annonce, ou décrivez le poste visé : le CV est rédigé à
        partir de votre Corpus, sans rien y ajouter. Ce qu'il ne couvre pas
        apparaît en Écart dans le rapport. Un CV fait ailleurs se dépose en PDF.
      </p>
      <NewCvForm
        plateformes={cvStore()
          .plateformes()
          .map(({ name, domains }) => ({ name, domains }))}
        unavailable={"unavailable" in choice ? choice.unavailable : undefined}
      />
    </div>
  );
}
