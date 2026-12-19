import { Download, ExternalLink } from "lucide-react";
import Link from "next/link";
import { cvPath } from "@/admin/sections";
import { cvFormats } from "@/corpus/cv-files";
import type { CvRow } from "@/corpus/cv-store";

const button =
  "inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral";

const empty =
  "rounded-xl bg-surface px-4 py-6 text-muted shadow-[0_0_0_1px_var(--line)]";

/**
 * The CV of a Candidature, beside it: its PDF as it leaves (a frozen or imported CV's
 * saved file, a draft's rendered from its saved version), with its downloads, named
 * after the company the Candidature goes to. Says so when there is no CV yet, or none
 * written.
 */
export function CandidatureCvPreview({
  cv,
  candidatureId,
}: {
  cv: CvRow | undefined;
  candidatureId: number;
}) {
  if (!cv) return <p className={empty}>Aucun CV pour l'instant.</p>;
  const page = (
    <Link
      href={`${cvPath}/${cv.id}`}
      className="font-medium text-accent underline"
    >
      {cv.generation === "running" ? "Suivre sa rédaction" : "Ouvrir le CV"}
    </Link>
  );
  if (cv.generation === "running") {
    return <p className={empty}>CV en cours de rédaction. {page}</p>;
  }
  if (cv.generation !== "done" || !(cv.files || cv.content)) {
    return (
      <p className={empty}>
        {cv.generation === "cancelled"
          ? "La rédaction de ce CV a été annulée."
          : "La rédaction de ce CV a échoué."}{" "}
        {page}
      </p>
    );
  }
  const file = (format: (typeof cvFormats)[number]) =>
    `/admin/cv-fichiers/${cv.id}/${format}?candidature=${candidatureId}`;
  const files = cv.files;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {cvFormats
          .filter((format) => !files || files[format])
          .map((format) => (
            <a key={format} href={file(format)} download className={button}>
              <Download aria-hidden="true" size={16} />
              Télécharger le {format.toUpperCase()}
            </a>
          ))}
        <a
          href={`${file("pdf")}&apercu`}
          target="_blank"
          rel="noopener"
          className={button}
        >
          <ExternalLink aria-hidden="true" size={16} />
          L'ouvrir dans un onglet
        </a>
      </div>
      <p className="text-sm text-muted">
        {files
          ? "Les fichiers tels qu'envoyés, gardés quand le CV a été figé."
          : "Un brouillon, dans sa version enregistrée : figez-le au moment de l'envoyer."}
      </p>
      <iframe
        src={`${file("pdf")}&apercu`}
        title="PDF du CV"
        className="h-[calc(100dvh-14rem)] min-h-96 w-full rounded-xl bg-surface shadow-[0_0_0_1px_var(--line)]"
      />
    </div>
  );
}
