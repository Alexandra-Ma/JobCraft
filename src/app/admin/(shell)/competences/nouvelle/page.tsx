import { saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { categoryChoices, usedByChoices } from "@/admin/skill-choices";
import { EntryHeader } from "@/components/admin/collection-list";
import { pagePadding } from "@/components/admin/frame";
import { SkillForm } from "@/components/admin/skill-form";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouvelleCompetence() {
  await requireSession();
  const corpus = corpusStore().readComplete();

  return (
    <main className={`max-w-4xl space-y-8 ${pagePadding}`}>
      <EntryHeader
        title="Nouvelle Compétence"
        listPath="/admin/competences"
        listTitle="Compétences"
        alwaysBack
      />
      <SkillForm
        action={saveEntry.bind(null, "skills", null)}
        initial={{ visibility: "public" }}
        creating
        categories={categoryChoices(corpus)}
        usedBy={usedByChoices(corpus)}
      />
    </main>
  );
}
