import { notFound } from "next/navigation";
import { deleteCvAction, saveCvAction } from "@/admin/cv-actions";
import { factOrigins } from "@/admin/fact-origins";
import { requireSession } from "@/admin/session";
import { cvUsagesOf } from "@/admin/usages";
import { EntryHeader } from "@/components/admin/collection-list";
import { CvEditor } from "@/components/admin/cv-editor";
import { CvView } from "@/components/admin/cv-view";
import { DeleteForm } from "@/components/admin/delete-form";
import { cvPageAttribute, PreviewSlot } from "@/components/admin/preview-slot";
import { cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import { toEdit } from "@/generator/cv-edit";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function Cv({ params }: PageProps<"/admin/cv/[id]">) {
  await requireSession();
  const { id } = await params;
  const cv = /^\d+$/.test(id) ? cvStore().get(Number(id)) : undefined;
  if (!cv) notFound();
  const failure =
    cv.generation === "failed" ? cvStore().failure(cv.id) : undefined;
  // A draft once written: Alexandra has the last word (ticket 06).
  const editable = cv.status === "draft" && cv.generation === "done";
  const origins = cv.content
    ? factOrigins(corpusStore().readComplete(), cv.content, cv.report)
    : {};

  const view = (
    <CvView
      cv={cv}
      {...(failure ? { failure } : {})}
      origins={origins}
      {...(editable && cv.content
        ? {
            editor: (
              <CvEditor
                action={saveCvAction.bind(null, cv.id)}
                initial={toEdit(cv.name, cv.content)}
                saved={cv.content}
                origins={origins}
              />
            ),
          }
        : {})}
    />
  );
  const deletion = (
    <DeleteForm
      action={deleteCvAction.bind(null, cv.id)}
      name="ce CV"
      usages={cvUsagesOf(cv.id)}
      consequence="C'est définitif : le CV, son Annonce ou sa Cible, et son historique disparaissent du Backoffice."
    />
  );

  return (
    <div className="space-y-8">
      <EntryHeader
        title={cv.name}
        listPath="/admin/cv"
        listTitle="CV générés"
      />
      {editable ? (
        // The review: everything on the left, the preview alone on the right, as
        // wide as an A4 page at most; the page takes the whole width.
        <div
          {...{ [cvPageAttribute]: "" }}
          data-full-width
          className="grid gap-8 xl:grid-cols-[minmax(22rem,1fr)_minmax(0,50rem)]"
        >
          <div className="min-w-0 space-y-8">
            {view}
            {deletion}
          </div>
          <PreviewSlot />
        </div>
      ) : (
        <>
          {view}
          {deletion}
        </>
      )}
    </div>
  );
}
