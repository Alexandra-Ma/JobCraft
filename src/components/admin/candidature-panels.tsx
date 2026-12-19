"use client";

import { Copy, Download, ExternalLink } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useId } from "react";
import type { Tone } from "@/admin/status-tones";
import { type CoverTextKind, coverTextKinds } from "@/corpus/cover-text-kinds";
import type { LetterHead } from "@/generator/letter-layout";
import {
  missingOf,
  paragraphsOf,
  passages,
  splitAtPassages,
} from "@/generator/passages";
import { type PreviewTab, useCoverTextView } from "./cover-text-context";
import { coverTextLabels, type TextStates } from "./cover-text-labels";
import { StatusBadge } from "./status-badge";
import { showToast } from "./toaster";

const order: PreviewTab[] = ["cv", ...coverTextKinds];

const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-surface px-4 font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-60";

const strip = "border-t border-line-soft bg-page px-4 py-3 text-sm text-muted";

/** What the letter of a Candidature is laid out with, and its file. */
export type LetterFile = {
  head: LetterHead;
  /** « Prenom_Nom_Lettre_Entreprise.pdf ». */
  name: string;
  /** Where its PDF is served. */
  href: string;
};

/** A text with its Passages à compléter set apart. */
function Marked({ text }: { text: string }) {
  return splitAtPassages(text).map((part, index) =>
    part.passage ? (
      <mark
        // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a text have no other identity
        key={index}
        className="rounded bg-accent-soft px-1 font-medium text-accent"
      >
        {part.text}
      </mark>
    ) : (
      part.text
    ),
  );
}

/**
 * What leaves with a Candidature, beside it: its CV (the panel it always had), its
 * Lettre de motivation and its Message d'accompagnement, one tab each. The CV comes
 * first.
 */
export function CandidaturePanels({
  cv,
  texts,
  letter,
  toSend,
}: {
  cv: ReactNode;
  texts: TextStates;
  letter: LetterFile;
  toSend: boolean;
}) {
  const { tab, showTab, typed } = useCoverTextView();
  const id = useId();
  const shown = (kind: CoverTextKind) => typed[kind] ?? texts[kind]?.text ?? "";
  const stateOf = (kind: CoverTextKind): { label: string; tone: Tone } => {
    const text = shown(kind);
    if (texts[kind]?.generation === "running") {
      return { label: "en cours", tone: "neutral" };
    }
    if (text === "") return { label: "à rédiger", tone: "neutral" };
    if (passages(text).length > 0) {
      return { label: "à compléter", tone: "warning" };
    }
    return toSend
      ? { label: "prêt", tone: "success" }
      : { label: "figé", tone: "neutral" };
  };

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    const next =
      order[(order.indexOf(tab) + step + order.length) % order.length] ?? "cv";
    showTab(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  };

  const copy = (text: string, done: string) => {
    navigator.clipboard.writeText(text).then(
      () => showToast("success", done),
      () =>
        showToast(
          "error",
          "La copie a échoué : sélectionnez le texte à la main.",
        ),
    );
  };

  return (
    <div className="space-y-3">
      <div
        role="tablist"
        aria-label="Ce qui part avec la Candidature"
        onKeyDown={move}
        className="flex flex-wrap gap-2"
      >
        {order.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            id={`${id}-tab-${name}`}
            aria-selected={tab === name}
            aria-controls={`${id}-panel-${name}`}
            tabIndex={tab === name ? 0 : -1}
            onClick={() => showTab(name)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral aria-selected:bg-brand aria-selected:text-white aria-selected:shadow-none"
          >
            {name === "cv" ? "CV" : coverTextLabels[name].tab}
            {name === "cv" ? null : (
              <StatusBadge tone={stateOf(name).tone}>
                {stateOf(name).label}
              </StatusBadge>
            )}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`${id}-panel-cv`}
        aria-labelledby={`${id}-tab-cv`}
        hidden={tab !== "cv"}
      >
        {cv}
      </div>

      {coverTextKinds.map((kind) => {
        const text = shown(kind);
        const left = passages(text);
        const labels = coverTextLabels[kind];
        const blocked = left.length > 0;
        return (
          <div
            key={kind}
            role="tabpanel"
            id={`${id}-panel-${kind}`}
            aria-labelledby={`${id}-tab-${kind}`}
            hidden={tab !== kind}
          >
            <section
              aria-labelledby={`${id}-${kind}`}
              className="overflow-hidden rounded-2xl bg-surface shadow-[0_0_0_1px_var(--line)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3">
                <div className="min-w-0">
                  <h2
                    id={`${id}-${kind}`}
                    className="text-xs font-semibold uppercase tracking-wider text-muted"
                  >
                    {labels.name}
                  </h2>
                  {kind === "letter" && text !== "" ? (
                    <p className="m-0 text-sm text-muted [overflow-wrap:anywhere]">
                      {letter.name}
                    </p>
                  ) : null}
                </div>
                {text === "" ? null : (
                  <div className="flex flex-wrap gap-2">
                    {kind === "letter" && !blocked ? (
                      <>
                        <a
                          href={letter.href}
                          download
                          aria-label="Télécharger le PDF de la lettre"
                          className={button}
                        >
                          <Download aria-hidden="true" size={16} />
                          PDF
                        </a>
                        <a
                          href={`${letter.href}?apercu`}
                          target="_blank"
                          rel="noopener"
                          aria-label="Ouvrir le PDF de la lettre dans un onglet"
                          className={`${button} w-11 px-0`}
                        >
                          <ExternalLink aria-hidden="true" size={16} />
                        </a>
                      </>
                    ) : null}
                    {kind === "letter" && blocked ? (
                      <button
                        type="button"
                        disabled
                        aria-describedby={`${id}-${kind}-blocked`}
                        className={button}
                      >
                        <Download aria-hidden="true" size={16} />
                        PDF
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={blocked}
                      aria-describedby={
                        blocked ? `${id}-${kind}-blocked` : undefined
                      }
                      onClick={() =>
                        copy(
                          text,
                          kind === "letter"
                            ? "Texte de la lettre copié."
                            : "Message copié.",
                        )
                      }
                      className={button}
                    >
                      <Copy aria-hidden="true" size={16} />
                      {kind === "letter" ? "Copier le texte" : "Copier"}
                    </button>
                  </div>
                )}
              </div>
              {blocked ? (
                <p id={`${id}-${kind}-blocked`} className={strip}>
                  Indisponible tant qu'il reste un Passage à compléter :{" "}
                  {left
                    .map((passage) => `« ${missingOf(passage)} »`)
                    .join(", ")}
                  .
                </p>
              ) : !toSend && text !== "" ? (
                <p className={strip}>
                  Le texte tel qu'envoyé. Pour le corriger, repassez la
                  Candidature à «&nbsp;à envoyer&nbsp;».
                </p>
              ) : kind === "letter" && text !== "" ? (
                <p className={strip}>
                  Le PDF reprend le texte enregistré ; «&nbsp;Copier le
                  texte&nbsp;» copie la lettre sans son en-tête, pour un e-mail.
                </p>
              ) : null}
              <div className="space-y-3 border-t border-line-soft px-4 py-6">
                {texts[kind]?.generation === "running" ? (
                  <p className="text-muted">
                    {kind === "letter"
                      ? "Lettre en cours de rédaction."
                      : "Message en cours de rédaction."}
                  </p>
                ) : text === "" ? (
                  <p className="text-muted">
                    {labels.none}
                    {toSend
                      ? ` Rédigez-${kind === "letter" ? "la" : "le"} depuis «\u00a0Lettre et message\u00a0».`
                      : null}
                  </p>
                ) : kind === "letter" ? (
                  <LetterPreview head={letter.head} text={text} />
                ) : (
                  <>
                    <p className="m-0 whitespace-pre-wrap break-words rounded-2xl bg-page p-4">
                      <Marked text={text} />
                    </p>
                    <p className="text-sm text-muted">
                      À coller dans le champ de la Plateforme ou dans le corps
                      d'un e-mail.
                    </p>
                  </>
                )}
              </div>
            </section>
          </div>
        );
      })}
    </div>
  );
}

/**
 * The letter as its PDF lays it out (`render-letter-pdf.tsx`): the banner of the
 * Profil, who it goes to, the place and the date, the object, the text as typed.
 */
function LetterPreview({ head, text }: { head: LetterHead; text: string }) {
  return (
    <div className="space-y-4 rounded-lg bg-white p-4 text-sm text-[#1e2d47] shadow-[0_0_0_1px_var(--line)] sm:p-8">
      <div className="rounded-xl bg-[#eef2ff] p-4">
        <p className="m-0 text-lg font-bold text-[#1a35a3]">{head.name}</p>
        <p className="m-0 font-bold">{head.title}</p>
        {head.contacts.map((contact) => (
          <p
            key={contact}
            className="m-0 text-[#4a5872] [overflow-wrap:anywhere]"
          >
            {contact}
          </p>
        ))}
      </div>
      <div className="text-right">
        {head.recipient ? <p className="m-0">{head.recipient}</p> : null}
        <p className="m-0 text-[#4a5872]">{head.placeAndDate}</p>
      </div>
      <p className="m-0 font-bold">Objet : {head.object}</p>
      <div className="flex flex-col gap-3 pt-2">
        {paragraphsOf(text).map((paragraph, index) => (
          <p
            // biome-ignore lint/suspicious/noArrayIndexKey: two paragraphs may share a text; the order is the identity.
            key={index}
            className="m-0 whitespace-pre-wrap break-words"
          >
            <Marked text={paragraph} />
          </p>
        ))}
      </div>
    </div>
  );
}
