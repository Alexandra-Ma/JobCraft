import { saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { categoryChoices, usedByChoices } from "@/admin/skill-choices";
import { EntryPage } from "@/components/admin/entry-page";
import { SkillForm } from "@/components/admin/skill-form";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouvelleCompetence() {
  await requireSession();
  const corpus = corpusStore().readComplete();

  return (
    <EntryPage
      title="Nouvelle Compétence"
      listPath="/admin/competences"
      listTitle="Compétences"
    >
      <SkillForm
        action={saveEntry.bind(null, "skills", null)}
        initial={{ visibility: "public" }}
        creating
        categories={categoryChoices(corpus)}
        usedBy={usedByChoices(corpus)}
      />
    </EntryPage>
  );
}
