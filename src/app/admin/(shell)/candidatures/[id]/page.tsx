import { ExternalLink, Newspaper } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { type CvReadiness, nextStep } from "@/admin/candidature-next-step";
import {
  changeCvAction,
  changeStatusAction,
  deleteCandidatureAction,
  relanceAction,
  saveNotesAction,
} from "@/admin/candidature-tracking-actions";
import { letterAimOf } from "@/admin/cover-material";
import {
  cancelCoverTextAction,
  saveCoverTextsAction,
} from "@/admin/cover-text-actions";
import { originsOf } from "@/admin/fact-origins";
import {
  annoncesPath,
  candidaturesPath,
  cvPath,
  settingsPath,
} from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { candidatureStatusTones } from "@/admin/status-tones";
import { GenerateFromAnnonce } from "@/components/admin/annonce-generate";
import { CandidatureCvPanel } from "@/components/admin/candidature-cv-panel";
import { CandidatureMenu } from "@/components/admin/candidature-menu";
import { NextStepForm } from "@/components/admin/candidature-next-step";
import { CandidaturePanels } from "@/components/admin/candidature-panels";
import {
  CvChangeForm,
  NotesForm,
} from "@/components/admin/candidature-tracking";
import { CoverTextCard } from "@/components/admin/cover-text-card";
import { CoverTextView } from "@/components/admin/cover-text-context";
import type { TextState } from "@/components/admin/cover-text-labels";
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
import {
  type CoverTextKind,
  coverTextKinds,
  coverTextStore,
} from "@/corpus/cover-text-store";
import { cvStore } from "@/corpus/cv-store";
import { settingsStore } from "@/corpus/settings-store";
import { corpusStore } from "@/corpus/store";
import { letterFileName, letterHead } from "@/generator/letter-layout";
import { passages } from "@/generator/passages";
import { providerFromEnv } from "@/generator/provider-from-env";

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
    case "message-written":
      return "Message rédigé";
    case "letter-written":
      return "Lettre rédigée";
    default:
      return event.type;
  }
}

/** Told before a text leaves with a Passage à compléter: it warns, it does not block. */
const unfinishedTexts: Record<string, string> = {
  letter:
    "La lettre garde un Passage à compléter : envoyée ainsi, elle ne pourra être ni téléchargée ni copiée.",
  message:
    "Le message garde un Passage à compléter : envoyé ainsi, il ne pourra pas être copié.",
  "letter+message":
    "La lettre et le message gardent un Passage à compléter : envoyés ainsi, ils ne pourront être ni téléchargés ni copiés.",
};

/** A Candidature: its next step, its CV, its Annonce, its Journal. */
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
  // A CV without a file is no CV to send.
  const cvReadiness: CvReadiness = !cv
    ? "none"
    : cv.generation === "running"
      ? "writing"
      : cv.generation !== "done" || !(cv.files || cv.content)
        ? "failed"
        : "ready";
  const toSend = candidature.status === "a-envoyer";
  // A CV is written for an Annonce that has its text, while the Candidature is to send.
  const generable = toSend && annonce?.archived ? annonce : undefined;
  const step = nextStep({
    status: candidature.status,
    cv: cvReadiness,
    canGenerate: generable !== undefined,
    toFollowUp,
  });

  // Its letter and its message: a Transmission has none.
  const letterAim = letterAimOf(candidature, annonce);
  const textOf = (kind: CoverTextKind): TextState | undefined => {
    const stored = letterAim
      ? coverTextStore().get(candidature.id, kind)
      : undefined;
    return stored
      ? {
          text: stored.text,
          generation: stored.generation,
          ...(stored.error ? { error: stored.error } : {}),
          version: stored.version,
          edited: stored.edited,
          report: stored.report,
        }
      : undefined;
  };
  const coverTexts = { letter: textOf("letter"), message: textOf("message") };
  const corpus = corpusStore().readComplete();
  // Texts that would leave with a Passage à compléter: told in « Prochaine étape ».
  const incomplete = coverTextKinds.filter(
    (kind) => passages(coverTexts[kind]?.text ?? "").length > 0,
  );
  const unfinished = unfinishedTexts[incomplete.join("+")];
  const provider = providerFromEnv();
  const cvPanel = (
    <CandidatureCvPanel
      cv={cv}
      candidatureId={candidature.id}
      toSend={toSend}
      change={
        toSend ? (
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
        ) : null
      }
      generate={
        generable && cvReadiness === "ready" ? (
          <GenerateFromAnnonce
            annonceId={generable.id}
            fromCandidature
            another
          />
        ) : null
      }
    />
  );
  return (
    <EntryPage
      title={candidatureLabel(candidature)}
      listPath={candidaturesPath}
      listTitle="Candidatures"
      wide
      subtitle={
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
          <StatusBadge tone={candidatureStatusTones[candidature.status]}>
            {candidatureStatusLabels[candidature.status]}
          </StatusBadge>
          depuis le {dayOf(candidature.statusAt)}
          <span className="rounded-full px-2 py-0.5 text-xs font-medium text-muted shadow-[0_0_0_1px_var(--line)]">
            {candidatureTypeLabels[candidature.type]}
          </span>
          {offerDate ? <span>Offre du {dayOf(offerDate)}</span> : null}
          {annonce?.annonce.plateforme ? (
            <span>{annonce.annonce.plateforme}</span>
          ) : null}
        </p>
      }
      actions={
        <>
          {annonce?.annonce.url ? (
            <a
              href={annonce.annonce.url}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-surface px-5 font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral sm:flex-none"
            >
              <ExternalLink aria-hidden="true" size={16} />
              Voir l'offre
            </a>
          ) : null}
          <CandidatureMenu
            deleteAction={deleteCandidatureAction.bind(null, candidature.id)}
            consequence={
              candidature.annonceId === undefined
                ? "C'est définitif : la Candidature, sa lettre, son message, ses Précisions et son Journal disparaissent, et ses statistiques avec eux. Son CV reste."
                : "C'est définitif : la Candidature, sa lettre, son message, ses Précisions et son Journal disparaissent, et ses statistiques avec eux. Son CV reste, et son Annonce redevient à traiter."
            }
          />
        </>
      }
    >
      {/* Side by side from a laptop up: the next step on the left, the CV as it leaves
          on the right. On a phone, the CV comes right after the next step. */}
      <CoverTextView>
        <div className="grid gap-8 lg:grid-cols-[minmax(20rem,1fr)_minmax(0,1.2fr)] xl:grid-cols-[minmax(22rem,1fr)_minmax(0,50rem)]">
          <div className="contents lg:block lg:min-w-0 lg:space-y-8">
            <div className="order-1 min-w-0 space-y-8">
              <section
                aria-labelledby="next-step"
                className={`space-y-4 rounded-2xl p-5 shadow-[0_0_0_1px_var(--line)] ${step.followUp ? "bg-accent-soft" : "bg-surface"}`}
              >
                <p
                  id="next-step"
                  className="text-xs font-semibold uppercase tracking-wider text-muted"
                >
                  Prochaine étape
                </p>
                <h2
                  className={`text-xl font-semibold ${step.followUp ? "text-accent" : ""}`}
                >
                  {step.title}
                </h2>
                <div className="space-y-1 text-muted">
                  {toSend ? (
                    <p>
                      {cvReadiness === "writing" ? (
                        <>
                          Vous pourrez l'envoyer dès que son CV sera rédigé.{" "}
                          <Link
                            href={`${cvPath}/${cv?.id}`}
                            className="font-medium text-accent underline"
                          >
                            Suivre sa rédaction
                          </Link>
                        </>
                      ) : cvReadiness === "ready" ? (
                        "Relisez le CV, postulez, puis déclarez l'envoi ici."
                      ) : cvReadiness === "failed" ? (
                        "La rédaction de son CV n'a pas abouti : relancez-la, ou choisissez un autre CV."
                      ) : generable ? (
                        "Commencez par son CV : générez-le, ou choisissez-en un dans le panneau « CV »."
                      ) : (
                        "Choisissez un CV dans le panneau « CV », postulez, puis déclarez l'envoi ici."
                      )}
                    </p>
                  ) : (
                    <>
                      <p>
                        {candidature.sentAt
                          ? `Envoyée le ${dayOf(candidature.sentAt)}`
                          : "Jamais envoyée"}
                        {waiting === undefined
                          ? null
                          : waiting === 0
                            ? " · sans nouvelle depuis aujourd'hui"
                            : ` · sans nouvelle depuis ${waiting}\u00a0jour${waiting > 1 ? "s" : ""}`}
                      </p>
                      <p>
                        {relances.length === 0
                          ? "Aucune relance."
                          : `${relances.length} relance${relances.length > 1 ? "s" : ""} : ${relances.map(shortDayOf).join(", ")}`}
                      </p>
                      {step.followUp ? (
                        <p>
                          Le seuil de {relanceThreshold}&nbsp;jours des{" "}
                          <Link href={settingsPath} className="underline">
                            Réglages
                          </Link>{" "}
                          est atteint.
                        </p>
                      ) : null}
                    </>
                  )}
                </div>
                {generable && step.primary?.kind === "generate" ? (
                  <GenerateFromAnnonce
                    annonceId={generable.id}
                    fromCandidature
                  />
                ) : null}
                <NextStepForm
                  changeStatus={changeStatusAction.bind(null, candidature.id)}
                  relance={relanceAction.bind(null, candidature.id)}
                  step={step}
                  current={candidature.status}
                  statuses={statusOptions}
                  cvDraft={
                    candidature.cv !== undefined && !candidature.cv.frozen
                  }
                  noCv={candidature.cv === undefined && toSend}
                  unfinished={toSend ? unfinished : undefined}
                  today={today}
                  undoMs={undoDelay}
                />
              </section>
              {letterAim &&
              !toSend &&
              (candidature.precisions !== "" ||
                coverTexts.letter ||
                coverTexts.message) ? (
                <section
                  aria-labelledby="cover-texts"
                  className="space-y-3 rounded-2xl bg-surface p-5 shadow-[0_0_0_1px_var(--line)]"
                >
                  <h2 id="cover-texts" className="text-lg font-semibold">
                    Lettre et message
                  </h2>
                  <p className="text-muted">
                    Les textes tels qu'envoyés, dans les onglets
                    «&nbsp;Lettre&nbsp;» et «&nbsp;Message&nbsp;» : ils ne
                    changent plus, ni leurs Précisions. Pour les corriger,
                    repassez la Candidature à «&nbsp;à envoyer&nbsp;».
                  </p>
                  {candidature.precisions === "" ? null : (
                    <div className="space-y-1">
                      <h3 className="font-medium">Précisions</h3>
                      <p className="whitespace-pre-wrap break-words text-muted">
                        {candidature.precisions}
                      </p>
                    </div>
                  )}
                  {candidature.viaIntermediary ? (
                    <p className="text-muted">
                      Annonce publiée par un Intermédiaire, employeur non nommé.
                    </p>
                  ) : null}
                </section>
              ) : null}
              {letterAim && toSend ? (
                <CoverTextCard
                  action={saveCoverTextsAction.bind(null, candidature.id)}
                  cancel={{
                    letter: cancelCoverTextAction.bind(
                      null,
                      candidature.id,
                      "letter",
                    ),
                    message: cancelCoverTextAction.bind(
                      null,
                      candidature.id,
                      "message",
                    ),
                  }}
                  precisions={candidature.precisions}
                  viaIntermediary={
                    candidature.type === "annonce"
                      ? candidature.viaIntermediary
                      : undefined
                  }
                  texts={coverTexts}
                  origins={originsOf(
                    corpus,
                    [coverTexts.letter, coverTexts.message].flatMap((text) =>
                      (text?.report.facts ?? []).flatMap(
                        (paragraph) => paragraph.facts,
                      ),
                    ),
                  )}
                  unavailable={
                    "unavailable" in provider ? provider.unavailable : undefined
                  }
                />
              ) : null}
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
                    detail={[
                      annonce.annonce.company,
                      annonce.annonce.plateforme,
                    ]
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
            </div>
          </div>
          <aside
            aria-label={
              letterAim
                ? "Aperçu du CV, de la lettre et du message"
                : "Aperçu du CV"
            }
            className="order-2 min-w-0 lg:sticky lg:top-4 lg:self-start"
          >
            {letterAim ? (
              <CandidaturePanels
                cv={cvPanel}
                texts={coverTexts}
                letter={{
                  head: letterHead(corpus, letterAim),
                  name: letterFileName(
                    corpus.profile.name,
                    candidature.recipient,
                  ),
                  href: `/admin/lettre-fichiers/${candidature.id}`,
                }}
                toSend={toSend}
              />
            ) : (
              cvPanel
            )}
          </aside>
        </div>
      </CoverTextView>
    </EntryPage>
  );
}
