import { Download, FileText, Newspaper } from "lucide-react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { annoncesPath, candidaturesPath, cvPath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { EntryHeader } from "@/components/admin/collection-list";
import { LinkCard } from "@/components/admin/link-card";
import { annonceStore } from "@/corpus/annonce-store";
import {
  type CandidatureEvent,
  candidatureLabel,
  candidatureStatuses,
  candidatureStatusLabels,
  candidatureStore,
  candidatureTypeLabels,
} from "@/corpus/candidature-store";
import { cvFormats } from "@/corpus/cv-files";
import { cvStore } from "@/corpus/cv-store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const longDay = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Paris",
});

/** A declared date, `YYYY-MM-DD`, or an instant, as a day in Paris. */
const dayOf = (date: string) =>
  longDay.format(new Date(date.length === 10 ? `${date}T12:00:00` : date));

const statusLabel = (status: unknown) => {
  const known = z.enum(candidatureStatuses).safeParse(status);
  return known.success ? candidatureStatusLabels[known.data] : String(status);
};

/** What a line of the Journal says, in French. */
function eventText(event: CandidatureEvent): string {
  switch (event.type) {
    case "created":
      return "Candidature créée";
    case "cv-attached": {
      const cv = cvStore().get(Number(event.data.cv));
      return `CV joint : ${cv?.name ?? "un CV supprimé depuis"}`;
    }
    case "status":
      return event.data.from === null
        ? `Statut : ${statusLabel(event.data.to)}`
        : `Statut : ${statusLabel(event.data.from)} → ${statusLabel(event.data.to)}`;
    default:
      return event.type;
  }
}

/** A Candidature: where it stands, its dates, its CV, its Annonce, its Journal. */
export default async function Candidature({
  params,
}: PageProps<"/admin/candidatures/[id]">) {
  await requireSession();
  const { id } = await params;
  const store = candidatureStore();
  const candidature = /^\d+$/.test(id) ? store.get(Number(id)) : undefined;
  if (!candidature) notFound();
  const annonce =
    candidature.annonceId === undefined
      ? undefined
      : annonceStore().get(candidature.annonceId);
  const cv = candidature.cv ? cvStore().get(candidature.cv.id) : undefined;
  const offerDate = annonce
    ? (annonce.annonce.postedAt ?? annonce.createdAt)
    : undefined;

  return (
    <div className="space-y-8">
      <EntryHeader
        title={candidatureLabel(candidature)}
        listPath={candidaturesPath}
        listTitle="Candidatures"
      />
      <p className="flex flex-wrap items-center gap-2 text-muted">
        <span className="rounded-full bg-neutral px-2 py-0.5 text-xs font-medium">
          {candidatureStatusLabels[candidature.status]}
        </span>
        depuis le {dayOf(candidature.statusAt)}
        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">
          {candidatureTypeLabels[candidature.type]}
        </span>
      </p>

      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]">
        {candidature.type === "annonce" ? null : (
          <>
            <dt className="font-medium">
              {candidature.type === "transmission"
                ? "Destinataire"
                : "Entreprise"}
            </dt>
            <dd className="m-0 text-muted">{candidature.recipient}</dd>
            <dt className="font-medium">Poste</dt>
            <dd className="m-0 text-muted">
              {candidature.title ?? "non précisé"}
            </dd>
          </>
        )}
        {offerDate ? (
          <>
            <dt className="font-medium">Date de l'offre</dt>
            <dd className="m-0 text-muted">{dayOf(offerDate)}</dd>
          </>
        ) : null}
        <dt className="font-medium">Date d'envoi</dt>
        <dd className="m-0 text-muted">
          {candidature.sentAt
            ? dayOf(candidature.sentAt)
            : "pas encore envoyée"}
        </dd>
      </dl>

      <section aria-labelledby="cv-transmis" className="space-y-3">
        <h2 id="cv-transmis" className="text-lg font-semibold">
          CV transmis
        </h2>
        {cv ? (
          <>
            <LinkCard
              href={`${cvPath}/${cv.id}`}
              icon={FileText}
              title={cv.name}
              badge={
                cv.origin === "imported"
                  ? "importé"
                  : cv.status === "frozen"
                    ? "figé"
                    : "brouillon"
              }
            />
            {cv.generation === "done" && (cv.files || cv.content) ? (
              <div className="flex flex-wrap gap-2">
                {cvFormats
                  .filter((format) => !cv.files || cv.files[format])
                  .map((format) => (
                    <a
                      key={format}
                      href={`/admin/cv-fichiers/${cv.id}/${format}`}
                      download
                      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
                    >
                      <Download aria-hidden="true" size={16} />
                      Télécharger le {format.toUpperCase()}
                    </a>
                  ))}
              </div>
            ) : null}
            <p className="text-sm text-muted">
              {cv.files
                ? "Les fichiers tels qu'envoyés, gardés quand le CV a été figé."
                : "Un brouillon : figez-le au moment de l'envoyer."}
            </p>
          </>
        ) : (
          <p className="text-muted">Aucun CV.</p>
        )}
      </section>

      {annonce ? (
        <section aria-labelledby="annonce" className="space-y-3">
          <h2 id="annonce" className="text-lg font-semibold">
            Annonce
          </h2>
          <LinkCard
            href={`${annoncesPath}/${annonce.id}`}
            icon={Newspaper}
            title={annonce.annonce.title}
            detail={[annonce.annonce.company, annonce.annonce.plateforme]
              .filter(Boolean)
              .join(" · ")}
          />
          <details className="rounded-xl bg-surface p-4 shadow-[0_0_0_1px_var(--line)]">
            <summary className="cursor-pointer font-medium">
              Texte de l'Annonce
            </summary>
            <div className="mt-3 whitespace-pre-wrap break-words">
              {annonce.annonce.text}
            </div>
          </details>
        </section>
      ) : null}

      {candidature.notes ? (
        <section aria-labelledby="notes" className="space-y-2">
          <h2 id="notes" className="text-lg font-semibold">
            Notes
          </h2>
          <p className="whitespace-pre-wrap">{candidature.notes}</p>
        </section>
      ) : null}

      <section aria-labelledby="journal" className="space-y-2">
        <h2 id="journal" className="text-lg font-semibold">
          Journal
        </h2>
        <ol className="m-0 list-none space-y-1 p-0">
          {store.journal(candidature.id).map((event) => (
            <li key={event.id} className="flex flex-wrap gap-x-3">
              <span className="w-36 shrink-0 text-muted tabular-nums">
                {dayOf(event.declaredAt)}
              </span>
              <span>{eventText(event)}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
