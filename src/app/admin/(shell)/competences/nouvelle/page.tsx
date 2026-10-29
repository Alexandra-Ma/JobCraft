import { saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { EntryHeader } from "@/components/admin/collection-list";
import { SkillForm } from "@/components/admin/skill-form";

export default async function NouvelleCompetence() {
  await requireSession();

  return (
    <main className="space-y-8">
      <EntryHeader
        title="Nouvelle Compétence"
        listPath="/admin/competences"
        listTitle="Compétences"
      />
      <SkillForm
        action={saveEntry.bind(null, "skills", null)}
        initial={{ visibility: "public", category: "frontend" }}
        creating
      />
    </main>
  );
}
