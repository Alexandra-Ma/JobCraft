import { ExternalLink, FileText, Newspaper } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import {
  changeCvAction,
  changeStatusAction,
  deleteCandidatureAction,
  relanceAction,
  saveNotesAction,
} from "@/admin/candidature-tracking-actions";
import {
  annoncesPath,
  candidaturesPath,
  cvPath,
  settingsPath,
} from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { candidatureStatusTones } from "@/admin/status-tones";
import { GenerateFromAnnonce } from "@/components/admin/annonce-generate";
import { CandidatureCvPreview } from "@/components/admin/candidature-cv-preview";
import {
  CvChangeForm,
  NotesForm,
  RelanceForm,
  StatusForm,
} from "@/components/admin/candidature-tracking";
import { DeleteForm } from "@/components/admin/delete-form";
import { EntryPage } from "@/components/admin/entry-page";
import { LinkCard } from "@/components/admin/link-card";
import { StatusBadge } from "@/components/admin/status-badge";
import { annonceStore } from "@/corpus/annonce-store";
import {
  type CandidatureEvent,
  candidatureLabel,
  candidatureStatuses,
  candidatureStatusLabels,
  candidatureStore,
  candidatureTypeLabels,
  daysWithoutNews,
  isToRelance,
  parisToday,
  undoDelay,
} from "@/corpus/candidature-store";
import { cvStore } from "@/corpus/cv-store";
import { settingsStore } from "@/corpus/settings-store";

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

const shortDay = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  timeZone: "Europe/Paris",
});

/** A declared date as « 12/10 ». */
const shortDayOf = (date: string) =>
  shortDay.format(new Date(`${date}T12:00:00`));

/** Every status, offered to move the Candidature to. */
const statusOptions = candidatureStatuses.map((status) => ({
  value: status,
  label: candidatureStatusLabels[status],
}));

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
    case "relance":
      return event.data.from === "envoyee"
        ? "Relance (statut : envoyée → relancée)"
        : "Relance";
    case "cv-changed": {
      if (event.data.to === null) return "CV retiré";
      const cv = cvStore().get(Number(event.data.to));
      return `${event.data.from === null ? "CV joint" : "CV changé"} : ${cv?.name ?? "un CV supprimé depuis"}`;
    }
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
  // Ticket 09: how long it has waited, and whether to follow it up.
  const waiting = daysWithoutNews(candidature);
  const { relanceThreshold } = settingsStore().read();
  const toFollowUp = isToRelance(candidature, relanceThreshold);
  const offerDate = annonce
    ? (annonce.annonce.postedAt ?? annonce.createdAt)
    : undefined;
  const relances = store.relances(candidature.id);
  const today = parisToday();

  return (
    <EntryPage
      title={candidatureLabel(candidature)}
      listPath={candidaturesPath}
      listTitle="Candidatures"
      wide
    >
      {/* Side by side from a laptop up: the follow-up on the left, the CV as it leaves
          on the right. On a phone, the CV comes right after its section. */}
      <div className="grid gap-8 lg:grid-cols-[minmax(20rem,1fr)_minmax(0,1.2fr)] xl:grid-cols-[minmax(22rem,1fr)_minmax(0,50rem)]">
        <div className="contents lg:block lg:min-w-0 lg:space-y-8">
          <div className="order-1 min-w-0 space-y-8">
            <p className="flex flex-wrap items-center gap-2 text-muted">
              <StatusBadge tone={candidatureStatusTones[candidature.status]}>
                {candidatureStatusLabels[candidature.status]}
              </StatusBadge>
              depuis le {dayOf(candidature.statusAt)}
              <span className="rounded-full px-2 py-0.5 text-xs font-medium text-muted shadow-[0_0_0_1px_var(--line)]">
                {candidatureTypeLabels[candidature.type]}
              </span>
            </p>
            {annonce?.annonce.url ? (
              <a
                href={annonce.annonce.url}
                target="_blank"
                rel="noopener"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
              >
                <ExternalLink aria-hidden="true" size={16} />
                Voir l'offre
              </a>
            ) : null}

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
              {waiting === undefined ? null : (
                <>
                  <dt className="font-medium">Sans nouvelle</dt>
                  <dd className="m-0 text-muted">
                    {waiting === 0
                      ? "depuis aujourd'hui"
                      : `depuis ${waiting}\u00a0jour${waiting > 1 ? "s" : ""}`}
                  </dd>
                </>
              )}
            </dl>
            {toFollowUp ? (
              <p className="rounded-lg bg-accent-soft px-3 py-2 font-medium text-accent">
                À relancer : sans nouvelle depuis {relanceThreshold}&nbsp;jours
                ou plus (seuil des{" "}
                <Link href={settingsPath} className="underline">
                  Réglages
                </Link>
                ).
              </p>
            ) : null}

            <section aria-labelledby="suivi" className="space-y-5">
              <h2 id="suivi" className="text-lg font-semibold">
                Suivi
              </h2>
              <StatusForm
                action={changeStatusAction.bind(null, candidature.id)}
                current={candidature.status}
                statuses={statusOptions}
                cvDraft={candidature.cv !== undefined && !candidature.cv.frozen}
                noCv={
                  candidature.cv === undefined &&
                  candidature.status === "a-envoyer"
                }
                today={today}
                undoMs={undoDelay}
              />
              <div className="space-y-3">
                <p>
                  {relances.length === 0
                    ? "Aucune relance."
                    : `${relances.length} relance${relances.length > 1 ? "s" : ""} : ${relances.map(shortDayOf).join(", ")}`}
                </p>
                {candidature.status === "envoyee" ||
                candidature.status === "relancee" ? (
                  <RelanceForm
                    action={relanceAction.bind(null, candidature.id)}
                    today={today}
                    undoMs={undoDelay}
                  />
                ) : null}
              </div>
            </section>

            <section aria-labelledby="cv" className="space-y-3">
              <h2 id="cv" className="text-lg font-semibold">
                CV
              </h2>
              {cv ? (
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
              ) : (
                <p className="text-muted">Aucun CV.</p>
              )}
              {candidature.status === "a-envoyer" ? (
                <>
                  {annonce?.archived ? (
                    <GenerateFromAnnonce
                      annonceId={annonce.id}
                      fromCandidature
                      busy={cv?.generation === "running"}
                    />
                  ) : null}
                  <CvChangeForm
                    action={changeCvAction.bind(null, candidature.id)}
                    current={candidature.cv ? String(candidature.cv.id) : ""}
                    cvs={cvStore()
                      .list()
                      .filter(
                        (choice) =>
                          choice.status === "frozen" ||
                          choice.generation === "done" ||
                          // Its own CV, even being written or failed.
                          choice.id === candidature.cv?.id,
                      )
                      .map((choice) => ({
                        value: String(choice.id),
                        label:
                          choice.status === "frozen"
                            ? choice.name
                            : choice.generation === "done"
                              ? `${choice.name} (brouillon)`
                              : `${choice.name} (pas encore rédigé)`,
                      }))}
                  />
                </>
              ) : (
                <p className="text-sm text-muted">
                  Elle est partie : son CV ne change plus. Pour le corriger,
                  repassez-la à « à envoyer ».
                </p>
              )}
            </section>
          </div>

          <div className="order-3 min-w-0 space-y-8">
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
                {annonce.archived ? (
                  <details className="rounded-xl bg-surface p-4 shadow-[0_0_0_1px_var(--line)]">
                    <summary className="cursor-pointer font-medium">
                      Texte de l'Annonce
                    </summary>
                    <div className="mt-3 whitespace-pre-wrap break-words">
                      {annonce.annonce.text}
                    </div>
                  </details>
                ) : (
                  <p className="text-sm text-muted">
                    Texte non archivé (importée d'un CSV).
                  </p>
                )}
              </section>
            ) : null}

            <NotesForm
              action={saveNotesAction.bind(null, candidature.id)}
              notes={candidature.notes}
            />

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

            <DeleteForm
              action={deleteCandidatureAction.bind(null, candidature.id)}
              name="cette Candidature"
              usages={[]}
              consequence={
                candidature.annonceId === undefined
                  ? "C'est définitif : la Candidature et son Journal disparaissent, et ses statistiques avec eux. Son CV reste."
                  : "C'est définitif : la Candidature et son Journal disparaissent, et ses statistiques avec eux. Son CV reste, et son Annonce redevient à traiter."
              }
            />
          </div>
        </div>
        <aside
          aria-label="Aperçu du CV"
          className="order-2 min-w-0 lg:sticky lg:top-4 lg:self-start"
        >
          <CandidatureCvPreview cv={cv} candidatureId={candidature.id} />
        </aside>
      </div>
    </EntryPage>
  );
}
