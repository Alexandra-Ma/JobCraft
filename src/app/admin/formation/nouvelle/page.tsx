import { saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { EntryHeader } from "@/components/admin/collection-list";
import { EducationForm } from "@/components/admin/education-form";

export default async function NouvelleFormation() {
  await requireSession();

  return (
    <main className="space-y-8">
      <EntryHeader
        title="Nouvelle Formation"
        listPath="/admin/formation"
        listTitle="Formation"
      />
      <EducationForm
        action={saveEntry.bind(null, "education", null)}
        initial={{ visibility: "public" }}
        creating
      />
    </main>
  );
}
