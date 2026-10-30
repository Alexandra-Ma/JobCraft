import { requireSession } from "@/admin/session";
import { CibleForm } from "@/components/admin/cible-form";
import { EntryHeader } from "@/components/admin/collection-list";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouveauCv() {
  await requireSession();

  return (
    <div className="space-y-8">
      <EntryHeader
        title="Nouveau CV"
        listPath="/admin/cv"
        listTitle="CV générés"
      />
      <p className="text-muted">
        Décrivez le poste visé : le CV est rédigé à partir de votre Corpus, sans
        rien y ajouter. Ce qu'il ne couvre pas apparaît en Écart dans le
        rapport.
      </p>
      <CibleForm />
    </div>
  );
}
