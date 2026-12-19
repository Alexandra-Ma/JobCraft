import { ArrowLeft, Download } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cvUsagesOf } from "@/admin/candidature-usages";
import {
  deleteCvAction,
  duplicateCvAction,
  freezeCvAction,
  renameCvAction,
  saveCvAction,
} from "@/admin/cv-actions";
import { factOrigins } from "@/admin/fact-origins";
import { candidaturesPath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { CvCandidatures } from "@/components/admin/cv-candidatures";
import { CvDocument } from "@/components/admin/cv-document";
import { CvEditor } from "@/components/admin/cv-editor";
import {
  CvNameForm,
  DuplicateForm,
  FreezeForm,
} from "@/components/admin/cv-steps";
import { CvView } from "@/components/admin/cv-view";
import { DeleteForm } from "@/components/admin/delete-form";
import { EntryPage } from "@/components/admin/entry-page";
import { cvPageAttribute, PreviewSlot } from "@/components/admin/preview-slot";
import { candidatureStore } from "@/corpus/candidature-store";
import { type CvRow, cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import { catalogFacts, cvCatalog } from "@/generator/cv-catalog";
import { toEdit } from "@/generator/cv-edit";
import { photoUsable } from "@/generator/cv-photo";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const longDay = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Paris",
});

export default async function Cv({ params }: PageProps<"/admin/cv/[id]">) {
  await requireSession();
  const { id } = await params;
  const cv = /^\d+$/.test(id) ? cvStore().get(Number(id)) : undefined;
  if (!cv) notFound();
  if (cv.origin === "imported") return <ImportedCv cv={cv} />;
  const failure =
    cv.generation === "failed" ? cvStore().failure(cv.id) : undefined;
  // A draft once written: Alexandra has the last word (ticket 06).
  const editable = cv.status === "draft" && cv.generation === "done";
  const frozen = cv.status === "frozen" && cv.content !== undefined;
  const corpus = corpusStore().readComplete();
  // What the review offers to add: all the Corpus holds (ADR 0016).
  const catalog = cvCatalog(corpus);
  const origins = cv.content
    ? factOrigins(
        corpus,
        cv.content,
        cv.report,
        editable ? catalogFacts(catalog) : [],
      )
    : {};
  const photo = photoUsable(corpus)
    ? { src: corpus.profile.photo.src, alt: corpus.profile.photo.alt.fr }
    : undefined;
  // The Candidature to send it is joined to, if any: where Alexandra came from.
  const joined = candidatureStore()
    .withCv(cv.id)
    .find((row) => row.status === "a-envoyer");
  const files = `/admin/cv-fichiers/${cv.id}`;
  // A new address at each save: the PDF preview reloads.
  const pdf = `${files}/pdf?apercu&v=${encodeURIComponent(cv.updatedAt)}`;

  const view = (
    <CvView
      cv={cv}
      {...(failure ? { failure } : {})}
      origins={origins}
      document={!frozen}
      {...(editable && cv.content
        ? {
            editor: (
              <CvEditor
                action={saveCvAction.bind(null, cv.id)}
                initial={toEdit(cv.name, cv.content)}
                saved={cv.content}
                catalog={catalog}
                origins={origins}
                pdf={pdf}
                {...(photo ? { photo } : {})}
              />
            ),
          }
        : {})}
    />
  );
  // The files: a draft's rendered from its saved version (ticket 07), a frozen CV's as
  // saved when frozen (ticket 08).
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
          {cv.frozenAt
            ? `Tels qu'enregistrés le ${longDay.format(new Date(cv.frozenAt))}, quand le CV a été figé.`
            : "La version enregistrée."}{" "}
          Envoyez le format que demande l'offre, le DOCX quand elle ne dit rien.
        </p>
        <div className="pt-2">
          {cv.status === "frozen" ? (
            <DuplicateForm action={duplicateCvAction.bind(null, cv.id)} />
          ) : (
            <FreezeForm action={freezeCvAction.bind(null, cv.id)} />
          )}
        </div>
        <p className="text-sm text-muted">
          {cv.status === "frozen"
            ? "Figé : son contenu ne se modifie plus. Dupliquez-le pour le réutiliser, sans son Annonce ni sa Cible."
            : "Au moment de l'envoyer, figez-le : ses fichiers sont gardés tels quels."}
        </p>
      </section>
    ) : null;
  const deletion = (
    <DeleteForm
      action={deleteCvAction.bind(null, cv.id)}
      name="ce CV"
      usages={cvUsagesOf(cv.id)}
      consequence={
        cv.files
          ? "C'est définitif : le CV, ses fichiers enregistrés, son Annonce ou sa Cible, et son historique disparaissent du Backoffice."
          : "C'est définitif : le CV, son Annonce ou sa Cible, et son historique disparaissent du Backoffice."
      }
    />
  );

  // A page of its own (2026-11-01): the review and a frozen CV take the whole width,
  // the rest a reading width.
  const wide = editable || (frozen && cv.content !== undefined);
  return (
    <EntryPage
      title={cv.name}
      listPath="/admin/cv"
      listTitle="CV"
      wide={wide}
      subtitle={
        cv.copiedFrom ? (
          <p className="mt-1 text-muted">
            Copie de{" "}
            <Link
              href={`/admin/cv/${cv.copiedFrom.id}`}
              className="font-medium text-accent underline"
            >
              {cv.copiedFrom.name}
            </Link>
          </p>
        ) : joined ? (
          // Started from a Candidature, or joined to it: the way back, even while
          // the CV is being written.
          <p className="mt-1">
            <Link
              href={`${candidaturesPath}/${joined.id}`}
              className="inline-flex min-h-11 items-center gap-2 font-medium text-accent underline"
            >
              <ArrowLeft aria-hidden="true" size={16} />
              Retour à la Candidature
            </Link>
          </p>
        ) : undefined
      }
    >
      {editable ? (
        // The review: everything on the left, the preview alone on the right, as
        // wide as an A4 page at most; the page takes the whole width.
        <div
          {...{ [cvPageAttribute]: "" }}
          className="grid gap-8 xl:grid-cols-[minmax(22rem,1fr)_minmax(0,50rem)]"
        >
          <div className="min-w-0 space-y-8">
            {downloads}
            <CvCandidatures cv={cv} />
            {view}
            {deletion}
          </div>
          <PreviewSlot />
        </div>
      ) : frozen && cv.content ? (
        // Frozen: the CV stays on the right, as in the review, without the choice of
        // view (ticket 08). On a phone, it comes right after the files.
        <div className="grid gap-8 xl:grid-cols-[minmax(22rem,1fr)_minmax(0,50rem)]">
          <div className="contents xl:block xl:min-w-0 xl:space-y-8">
            <div className="order-1 space-y-8">
              <CvNameForm
                action={renameCvAction.bind(null, cv.id)}
                name={cv.name}
              />
              {downloads}
              <CvCandidatures cv={cv} />
            </div>
            <div className="order-3 min-w-0">{view}</div>
            <div className="order-4">{deletion}</div>
          </div>
          <aside
            aria-label="Aperçu du CV"
            className="order-2 min-w-0 xl:sticky xl:top-4 xl:max-h-[calc(100dvh-2rem)] xl:self-start xl:overflow-y-auto"
          >
            <CvDocument content={cv.content} {...(photo ? { photo } : {})} />
          </aside>
        </div>
      ) : (
        <>
          {downloads}
          <CvCandidatures cv={cv} />
          {view}
          {deletion}
        </>
      )}
    </EntryPage>
  );
}

/**
 * A CV importé (ticket 09): its name, its PDF as dropped, shown on the right (after the
 * file on a phone), and its deletion. No content to review, nothing to duplicate.
 */
function ImportedCv({ cv }: { cv: CvRow }) {
  const pdf = `/admin/cv-fichiers/${cv.id}/pdf`;
  return (
    <EntryPage title={cv.name} listPath="/admin/cv" listTitle="CV" wide>
      <div className="grid gap-8 xl:grid-cols-[minmax(22rem,1fr)_minmax(0,50rem)]">
        <div className="contents xl:block xl:min-w-0 xl:space-y-8">
          <div className="order-1 space-y-8">
            <CvNameForm
              action={renameCvAction.bind(null, cv.id)}
              name={cv.name}
            />
            <section aria-labelledby="fichiers" className="space-y-2">
              <h2 id="fichiers" className="text-lg font-semibold">
                Fichier
              </h2>
              <a
                href={pdf}
                download
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
              >
                <Download aria-hidden="true" size={16} />
                Télécharger le PDF
              </a>
              <p className="text-sm text-muted">
                Déposé le {longDay.format(new Date(cv.createdAt))}, gardé tel
                quel : un CV fait en dehors de l'app, sans contenu à relire ni
                rapport.
              </p>
            </section>
            <CvCandidatures cv={cv} />
          </div>
          <div className="order-3">
            <DeleteForm
              action={deleteCvAction.bind(null, cv.id)}
              name="ce CV"
              usages={cvUsagesOf(cv.id)}
              consequence="C'est définitif : le CV, son fichier et son historique disparaissent du Backoffice."
            />
          </div>
        </div>
        <aside
          aria-label="Aperçu du CV"
          className="order-2 min-w-0 space-y-2 xl:sticky xl:top-4 xl:self-start"
        >
          <p className="text-sm text-muted">
            <a
              href={`${pdf}?apercu`}
              target="_blank"
              rel="noopener"
              className="font-medium text-accent underline"
            >
              L'ouvrir dans un onglet
            </a>
          </p>
          <iframe
            src={`${pdf}?apercu`}
            title="PDF du CV importé"
            className="h-[calc(100dvh-12rem)] min-h-96 w-full rounded-xl bg-surface shadow-[0_0_0_1px_var(--line)]"
          />
        </aside>
      </div>
    </EntryPage>
  );
}
