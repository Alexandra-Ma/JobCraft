import { FileUp } from "lucide-react";
import Link from "next/link";
import { candidaturesPath, importCandidaturesPath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { EntryHeader } from "@/components/admin/collection-list";
import { pagePadding } from "@/components/admin/frame";
import {
  type CandidatureKind,
  NewCandidatureForm,
} from "@/components/admin/new-candidature-form";
import { annonceStatusLabels, annonceStore } from "@/corpus/annonce-store";
import { parisToday } from "@/corpus/candidature-store";
import { cvStore } from "@/corpus/cv-store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const kindOf = (type: unknown): CandidatureKind | undefined =>
  type === "annonce" || type === "spontanee" || type === "transmission"
    ? type
    : undefined;

/**
 * A new Candidature (ticket 06). From a CV (`?cv=`, from its page): that CV chosen,
 * a Cible's company and job typed already (`?type=spontanee`), already sent once the
 * CV was frozen for it (`?envoyee`).
 */
export default async function NouvelleCandidature({
  searchParams,
}: PageProps<"/admin/candidatures/nouvelle">) {
  await requireSession();
  const params = await searchParams;
  const cvs = cvStore().list();
  const fromCv =
    typeof params.cv === "string" && /^\d+$/.test(params.cv)
      ? cvs.find((cv) => cv.id === Number(params.cv))
      : undefined;
  const cible =
    fromCv?.source?.kind === "cible" ? fromCv.source.cible : undefined;
  const annonces = annonceStore()
    .list()
    .filter(
      (row) =>
        (row.status === "a-traiter" || row.status === "ecartee") &&
        row.candidatureId === undefined,
    )
    .map((row) => ({
      id: row.id,
      title: row.annonce.title,
      detail: [row.annonce.company, row.annonce.plateforme]
        .filter(Boolean)
        .join(" · "),
      badge: annonceStatusLabels[row.status],
    }));

  // A page of its own, the whole width (2026-11-01): no list beside it.
  return (
    <main className={`max-w-4xl space-y-8 ${pagePadding}`}>
      <EntryHeader
        title="Nouvelle Candidature"
        listPath={candidaturesPath}
        listTitle="Candidatures"
        alwaysBack
      />
      <p className="text-muted">
        Une réponse à une Annonce, une Candidature spontanée envoyée sans offre,
        ou la Transmission d'un CV qu'on vous a demandé (France Travail, un
        cabinet, le réseau), qui ne compte pas dans les statistiques.
      </p>
      <Link
        href={importCandidaturesPath}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
      >
        <FileUp aria-hidden="true" size={16} />
        Importer un fichier CSV
      </Link>
      <NewCandidatureForm
        annonces={annonces}
        cvs={cvs
          .filter(
            (cv) =>
              cv.status === "frozen" ||
              (cv.generation === "done" && cv.content !== undefined),
          )
          .map((cv) => ({
            id: cv.id,
            name: cv.name,
            frozen: cv.status === "frozen",
          }))}
        today={parisToday()}
        initial={{
          kind: kindOf(params.type) ?? (fromCv ? "spontanee" : "annonce"),
          ...(fromCv ? { cvId: fromCv.id } : {}),
          ...("envoyee" in params ? { status: "envoyee" as const } : {}),
          ...(cible?.company ? { recipient: cible.company } : {}),
          ...(cible ? { title: cible.title } : {}),
        }}
      />
    </main>
  );
}
