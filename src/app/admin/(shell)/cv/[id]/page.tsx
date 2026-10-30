import { Download } from "lucide-react";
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
import { photoUsable } from "@/generator/cv-photo";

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
  const corpus = corpusStore().readComplete();
  const origins = cv.content ? factOrigins(corpus, cv.content, cv.report) : {};
  const photo = photoUsable(corpus)
    ? { src: corpus.profile.photo.src, alt: corpus.profile.photo.alt.fr }
    : undefined;
  const files = `/admin/cv-fichiers/${cv.id}`;
  // A new address at each save: the PDF preview reloads.
  const pdf = `${files}/pdf?apercu&v=${encodeURIComponent(cv.updatedAt)}`;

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
                pdf={pdf}
                {...(photo ? { photo } : {})}
              />
            ),
          }
        : {})}
    />
  );
  // The files, rendered from the saved CV (ticket 07).
  const downloads =
    cv.generation === "done" && cv.content ? (
      <section aria-labelledby="fichiers" className="space-y-2">
        <h2 id="fichiers" className="text-lg font-semibold">
          Fichiers
        </h2>
        <div className="flex flex-wrap gap-2">
          {(["pdf", "docx"] satisfies ("pdf" | "docx")[]).map((format) => (
            <a
              key={format}
              href={`${files}/${format}`}
              download
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
            >
              <Download aria-hidden="true" size={16} />
              Télécharger le {format.toUpperCase()}
            </a>
          ))}
        </div>
        <p className="text-sm text-muted">
          La version enregistrée. Envoyez le format que demande l'offre, le DOCX
          quand elle ne dit rien.
        </p>
      </section>
    ) : null;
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
            {downloads}
            {view}
            {deletion}
          </div>
          <PreviewSlot />
        </div>
      ) : (
        <>
          {downloads}
          {view}
          {deletion}
        </>
      )}
    </div>
  );
}
