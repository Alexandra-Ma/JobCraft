import { saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { categoryChoices } from "@/admin/skill-choices";
import { EntryHeader } from "@/components/admin/collection-list";
import { SkillForm } from "@/components/admin/skill-form";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouvelleCompetence() {
  await requireSession();

  return (
    <div className="space-y-8">
      <EntryHeader
        title="Nouvelle Compétence"
        listPath="/admin/competences"
        listTitle="Compétences"
      />
      <SkillForm
        action={saveEntry.bind(null, "skills", null)}
        initial={{ visibility: "public" }}
        creating
        categories={categoryChoices(corpusStore().readComplete())}
      />
    </div>
  );
}
