import { Download, ExternalLink } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cvPath } from "@/admin/sections";
import { cvFormats } from "@/corpus/cv-files";
import type { CvRow } from "@/corpus/cv-store";
import { StatusBadge } from "./status-badge";

const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-surface px-4 font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral";

const strip = "border-t border-line-soft bg-page px-4 py-3 text-sm text-muted";

/**
 * The CV of a Candidature, beside it, with all that is done to it: its name and its
 * downloads (named after the company the Candidature goes to), what changes it while
 * the Candidature is to send (`change`, `generate`), then its PDF as it leaves (a
 * frozen or imported CV's saved file, a draft's rendered from its saved version). Says
 * so when there is no CV yet, or none written.
 */
export function CandidatureCvPanel({
  cv,
  candidatureId,
  toSend,
  change,
  generate,
}: {
  cv: CvRow | undefined;
  candidatureId: number;
  /** Still « à envoyer »: its CV can change. */
  toSend: boolean;
  /** « Changer de CV », shown while it is to send. */
  change: ReactNode;
  /** « Générer un nouveau CV », when one can be written in place of this one. */
  generate: ReactNode;
}) {
  return (
    <section
      aria-labelledby="cv"
      className="overflow-hidden rounded-2xl bg-surface shadow-[0_0_0_1px_var(--line)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h2
            id="cv"
            className="text-xs font-semibold uppercase tracking-wider text-muted"
          >
            CV
          </h2>
          {cv ? (
            <Link
              href={`${cvPath}/${cv.id}`}
              className="inline-flex min-h-11 min-w-0 flex-wrap items-center gap-x-2 font-semibold text-accent no-underline [overflow-wrap:anywhere]"
            >
              {/* The name alone is underlined, not its badge. */}
              <span className="underline">{cv.name}</span>
              <StatusBadge tone="neutral">
                {cv.origin === "imported"
                  ? "importé"
                  : cv.status === "frozen"
                    ? "figé"
                    : "brouillon"}
              </StatusBadge>
            </Link>
          ) : (
            <span className="text-muted">Aucun CV</span>
          )}
        </div>
        {cv && isWritten(cv) ? (
          <Downloads cv={cv} candidatureId={candidatureId} />
        ) : null}
      </div>
      {toSend ? (
        <div className={`${strip} flex flex-wrap items-center gap-x-4 gap-y-1`}>
          {change}
          {generate}
        </div>
      ) : (
        <p className={strip}>
          {cv
            ? "Les fichiers tels qu'envoyés : son CV ne change plus. Pour le corriger, repassez la Candidature à «\u00a0à envoyer\u00a0»."
            : "Elle est partie sans CV. Pour lui en joindre un, repassez la Candidature à «\u00a0à envoyer\u00a0»."}
        </p>
      )}
      {!cv ? (
        <p className="border-t border-line-soft px-4 py-6 text-muted">
          Aucun CV pour l'instant.
        </p>
      ) : isWritten(cv) ? (
        <iframe
          src={`${fileOf(cv.id, "pdf", candidatureId)}&apercu`}
          title="PDF du CV"
          className="block h-[calc(100dvh-15rem)] min-h-96 w-full border-t border-line-soft bg-surface"
        />
      ) : (
        <p className="border-t border-line-soft px-4 py-6 text-muted">
          {cv.generation === "running"
            ? "CV en cours de rédaction."
            : cv.generation === "cancelled"
              ? "La rédaction de ce CV a été annulée."
              : "La rédaction de ce CV a échoué."}{" "}
          <Link
            href={`${cvPath}/${cv.id}`}
            className="font-medium text-accent underline"
          >
            {cv.generation === "running"
              ? "Suivre sa rédaction"
              : "Ouvrir le CV"}
          </Link>
        </p>
      )}
    </section>
  );
}

/** A CV has a file to show: written, with its content or its saved files. */
const isWritten = (cv: CvRow) =>
  cv.generation === "done" && Boolean(cv.files || cv.content);

/** A file of the CV, named after the company the Candidature goes to. */
const fileOf = (
  cvId: number,
  format: (typeof cvFormats)[number],
  candidatureId: number,
) => `/admin/cv-fichiers/${cvId}/${format}?candidature=${candidatureId}`;

/** The files of the CV to download, and its PDF in a tab. */
function Downloads({
  cv,
  candidatureId,
}: {
  cv: CvRow;
  candidatureId: number;
}) {
  const files = cv.files;
  return (
    <div className="flex flex-wrap gap-2">
      {cvFormats
        .filter((format) => !files || files[format])
        .map((format) => (
          <a
            key={format}
            href={fileOf(cv.id, format, candidatureId)}
            download
            aria-label={`Télécharger le ${format.toUpperCase()}`}
            className={button}
          >
            <Download aria-hidden="true" size={16} />
            {format.toUpperCase()}
          </a>
        ))}
      <a
        href={`${fileOf(cv.id, "pdf", candidatureId)}&apercu`}
        target="_blank"
        rel="noopener"
        aria-label="Ouvrir le PDF dans un onglet"
        className={`${button} w-11 px-0`}
      >
        <ExternalLink aria-hidden="true" size={16} />
      </a>
    </div>
  );
}
