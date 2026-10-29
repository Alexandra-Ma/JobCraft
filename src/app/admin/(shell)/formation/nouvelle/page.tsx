import { saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { EntryHeader } from "@/components/admin/collection-list";
import { EducationForm } from "@/components/admin/education-form";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouvelleFormation() {
  await requireSession();

  return (
    <div className="space-y-8">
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
    </div>
  );
}
