import { saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { EducationForm } from "@/components/admin/education-form";
import { EntryPage } from "@/components/admin/entry-page";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouvelleFormation() {
  await requireSession();

  return (
    <EntryPage
      title="Nouvelle Formation"
      listPath="/admin/formation"
      listTitle="Formation"
    >
      <EducationForm
        action={saveEntry.bind(null, "education", null)}
        initial={{ visibility: "public" }}
        creating
      />
    </EntryPage>
  );
}
