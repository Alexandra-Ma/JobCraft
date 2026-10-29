import { notFound } from "next/navigation";
import { deleteEntry, saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { usagesOf } from "@/admin/usages";
import { EntryHeader } from "@/components/admin/collection-list";
import { DeleteForm } from "@/components/admin/delete-form";
import { EducationForm } from "@/components/admin/education-form";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function ModifierFormation({
  params,
}: PageProps<"/admin/formation/[id]">) {
  await requireSession();
  const { id } = await params;
  const entry = corpusStore()
    .readComplete()
    .education.find((education) => education.id === id);
  if (!entry) notFound();

  return (
    <div className="space-y-8">
      <EntryHeader
        title={entry.title.fr}
        listPath="/admin/formation"
        listTitle="Formation"
      />
      <EducationForm
        action={saveEntry.bind(null, "education", id)}
        initial={entry}
        creating={false}
      />
      <DeleteForm
        action={deleteEntry.bind(null, "education", id)}
        usages={usagesOf(corpusStore().readComplete(), "education", id)}
        name="cette Formation"
      />
    </div>
  );
}
