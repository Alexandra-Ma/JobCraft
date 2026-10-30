import { notFound } from "next/navigation";
import { deleteCvAction } from "@/admin/cv-actions";
import { requireSession } from "@/admin/session";
import { cvUsagesOf } from "@/admin/usages";
import { EntryHeader } from "@/components/admin/collection-list";
import { CvView } from "@/components/admin/cv-view";
import { DeleteForm } from "@/components/admin/delete-form";
import { cvStore } from "@/corpus/cv-store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function Cv({ params }: PageProps<"/admin/cv/[id]">) {
  await requireSession();
  const { id } = await params;
  const cv = /^\d+$/.test(id) ? cvStore().get(Number(id)) : undefined;
  if (!cv) notFound();
  const failure =
    cv.generation === "failed" ? cvStore().failure(cv.id) : undefined;

  return (
    <div className="space-y-8">
      <EntryHeader
        title={cv.name}
        listPath="/admin/cv"
        listTitle="CV générés"
      />
      <CvView cv={cv} {...(failure ? { failure } : {})} />
      <DeleteForm
        action={deleteCvAction.bind(null, cv.id)}
        name="ce CV"
        usages={cvUsagesOf(cv.id)}
        consequence="C'est définitif : le CV, sa Cible et son historique disparaissent du Backoffice."
      />
    </div>
  );
}
