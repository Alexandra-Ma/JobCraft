"use client";

import { PenLine, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FactOrigins } from "@/admin/fact-origins";
import { type FieldErrors, valueAt } from "@/admin/form";
import { type CoverTextKind, coverTextKinds } from "@/corpus/cover-text-kinds";
import { missingOf, passages } from "@/generator/passages";
import { useCoverTextView } from "./cover-text-context";
import {
  coverTextLabels,
  type TextState,
  type TextStates,
} from "./cover-text-labels";
import { type EntryAction, EntryForm } from "./entry-form";
import { inputClass, TextField } from "./fields";
import { Modal, modalButtonClass, modalPrimaryClass } from "./modal";

const secondary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-surface px-5 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-60";

const note = "rounded-lg bg-accent-soft px-3 py-2 text-sm text-ink";

const isWritten = (text: TextState | undefined): text is TextState =>
  text !== undefined && text.text !== "";

/**
 * « Lettre et message » of a Candidature still to send: its Précisions, then its Lettre
 * de motivation and its Message d'accompagnement, each written on demand in the
 * background and edited by hand. One form: « Rédiger… » saves the Précisions it writes
 * from, and what was typed in the other text.
 */
export function CoverTextCard({
  action,
  cancel,
  precisions,
  viaIntermediary,
  texts,
  origins,
  unavailable,
}: {
  action: EntryAction;
  cancel: Record<CoverTextKind, () => Promise<void>>;
  precisions: string;
  /** Whether its Annonce goes through an Intermédiaire; none for a Candidature spontanée. */
  viaIntermediary: boolean | undefined;
  texts: TextStates;
  /** Where the Faits the texts cite come from, for their report. */
  origins: FactOrigins;
  /** Why no text can be written, when no Provider is configured. */
  unavailable: string | undefined;
}) {
  return (
    <section
      aria-labelledby="cover-texts"
      className="space-y-4 rounded-2xl bg-surface p-5 shadow-[0_0_0_1px_var(--line)]"
    >
      <h2 id="cover-texts" className="text-lg font-semibold">
        Lettre et message
      </h2>
      <EntryForm
        // A text just written replaces what the form held.
        key={coverTextKinds
          .map((kind) => `${texts[kind]?.generation}-${texts[kind]?.version}`)
          .join("|")}
        action={action}
        initial={{
          precisions,
          ...(viaIntermediary === undefined
            ? {}
            : { viaIntermediary: viaIntermediary ? "true" : "" }),
          ...Object.fromEntries(
            coverTextKinds.flatMap((kind) => {
              const text = texts[kind];
              return isWritten(text) ? [[kind, text.text]] : [];
            }),
          ),
        }}
        label="Lettre et message"
        languages={false}
        savedMessage="Lettre et message : enregistré."
        fields={(values, errors) => (
          <Fields
            values={values}
            errors={errors}
            cancel={cancel}
            withIntermediary={viaIntermediary !== undefined}
            texts={texts}
            origins={origins}
            unavailable={unavailable}
          />
        )}
      />
    </section>
  );
}

function Fields({
  values,
  errors,
  cancel,
  withIntermediary,
  texts,
  origins,
  unavailable,
}: {
  values: unknown;
  errors: FieldErrors | undefined;
  cancel: Record<CoverTextKind, () => Promise<void>>;
  withIntermediary: boolean;
  texts: TextStates;
  origins: FactOrigins;
  unavailable: string | undefined;
}) {
  const { kind: chosen, showTab } = useCoverTextView();
  const [precisions, setPrecisions] = useState(valueAt(values, "precisions"));
  const [viaIntermediary, setViaIntermediary] = useState(
    valueAt(values, "viaIntermediary") === "true",
  );
  const nothingWritten = coverTextKinds.every(
    (kind) => !isWritten(texts[kind]),
  );

  return (
    <>
      <TextField
        name="precisions"
        label="Précisions"
        hint="Ce que vous savez de l'entreprise, ce qui vous motive, à qui écrire, le ton voulu. Elles servent à la lettre et au message, et à rien d'autre."
        placeholder="Ex. : leur refonte en React m'intéresse, j'utilise leur produit ; écrire à Mme Durand ; rester sobre."
        defaultValue={valueAt(values, "precisions")}
        errors={errors}
        multiline
        rows={4}
        onInput={setPrecisions}
      />
      {precisions.trim() === "" && nothingWritten && !viaIntermediary ? (
        <p className={note}>
          Sans Précisions, la motivation sera un Passage à compléter : rien
          n'est inventé à votre place.
        </p>
      ) : null}
      {withIntermediary ? (
        <div className="space-y-1">
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              name="viaIntermediary"
              value="true"
              defaultChecked={viaIntermediary}
              onChange={(event) => setViaIntermediary(event.target.checked)}
              aria-describedby="via-intermediary-hint"
              className="size-4 shrink-0"
            />
            Annonce publiée par un Intermédiaire, employeur non nommé
          </label>
          <p id="via-intermediary-hint" className={note}>
            Cabinet, agence ou chasseur de têtes qui recrute pour un client. Le
            texte s'adresse à lui, ne dit rien de l'employeur, et sa motivation
            porte sur le poste : aucun Passage à compléter sur l'entreprise.
          </p>
        </div>
      ) : null}

      {/* biome-ignore lint/a11y/useSemanticElements: a group of two toggle buttons, not a form's fieldset */}
      <div
        role="group"
        aria-label="Texte à rédiger"
        className="flex max-w-full flex-wrap gap-1 self-start rounded-3xl bg-neutral p-1"
      >
        {coverTextKinds.map((kind) => (
          <button
            key={kind}
            type="button"
            aria-pressed={chosen === kind}
            onClick={() => showTab(kind)}
            className="min-h-10 rounded-full px-4 font-semibold text-muted aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-[0_0_0_1px_var(--line)]"
          >
            {coverTextLabels[kind].name}
          </button>
        ))}
      </div>

      {coverTextKinds.map((kind) => (
        // Both stay in the form: what was typed in the one not shown is not lost.
        <div key={kind} hidden={chosen !== kind} className="space-y-4">
          <TextBlock
            kind={kind}
            text={texts[kind]}
            shown={valueAt(values, kind)}
            errors={errors}
            cancel={cancel[kind]}
            origins={origins}
            unavailable={unavailable}
          />
        </div>
      ))}
    </>
  );
}

/** One text of the card: its writing under way, its failure, its field, or its button. */
function TextBlock({
  kind,
  text,
  shown,
  errors,
  cancel,
  origins,
  unavailable,
}: {
  kind: CoverTextKind;
  text: TextState | undefined;
  /** What its field holds at first: the saved text, or the one sent with an error. */
  shown: string;
  errors: FieldErrors | undefined;
  cancel: () => Promise<void>;
  origins: FactOrigins;
  unavailable: string | undefined;
}) {
  const { showTab, typeText } = useCoverTextView();
  const [rewriting, setRewriting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const rewrite = useRef<HTMLButtonElement>(null);
  const labels = coverTextLabels[kind];
  const written = isWritten(text);
  const [typed, setTyped] = useState(shown);
  // The preview shows what this field holds, from its first display (a saved text, or
  // the saved one back after « Annuler les modifications »).
  useEffect(() => {
    typeText(kind, written ? shown : null);
    return () => typeText(kind, null);
  }, [typeText, kind, written, shown]);
  const left = passages(typed);
  const running = text?.generation === "running";

  return (
    <>
      {running ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <output className="font-medium">{labels.running}</output>
          <button type="submit" formAction={cancel} className={secondary}>
            Annuler la rédaction
          </button>
        </div>
      ) : null}

      {!running && text?.generation === "failed" ? (
        <p className="text-sm text-error">
          La rédaction {labels.ofThe} a échoué
          {text.error ? ` : ${text.error}` : "."}
        </p>
      ) : null}
      {!running && text?.generation === "cancelled" && !written ? (
        <p className="text-sm text-muted">
          La rédaction {labels.ofThe} a été annulée.
        </p>
      ) : null}

      {written && !running ? (
        <div className="space-y-2">
          {left.length > 0 ? (
            <p className={note}>
              {left.length === 1
                ? "1 Passage à compléter"
                : `${left.length} Passages à compléter`}{" "}
              : {left.map((passage) => `« ${missingOf(passage)} »`).join(", ")}.
              Remplacez le texte entre crochets par votre phrase.
            </p>
          ) : null}
          <TextField
            name={kind}
            label={labels.name}
            defaultValue={shown}
            errors={errors}
            multiline
            rows={labels.rows}
            onInput={(value) => {
              setTyped(value);
              typeText(kind, value);
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="m-0 text-sm text-muted tabular-nums">
              {labels.size(typed)}
            </p>
            <button
              type="button"
              aria-expanded={rewriting}
              aria-controls={`rewrite-${kind}`}
              onClick={() => setRewriting(!rewriting)}
              className="min-h-11 font-medium text-accent underline"
            >
              Régénérer…
            </button>
          </div>
          <div
            id={`rewrite-${kind}`}
            hidden={!rewriting}
            className="space-y-2 rounded-xl bg-page p-3"
          >
            <label
              htmlFor={`instruction-${kind}`}
              className="block text-sm font-medium"
            >
              Consigne pour cette nouvelle version (facultative)
            </label>
            {/* `$`: sent with the form, but not a change to save. */}
            <input
              id={`instruction-${kind}`}
              name={`$instruction-${kind}`}
              type="text"
              maxLength={500}
              placeholder="Ex. : plus courte, insister sur l'accessibilité."
              onKeyDown={(event) => {
                // Entrée would press the first button of the form, not this one.
                if (event.key !== "Enter") return;
                event.preventDefault();
                rewrite.current?.click();
              }}
              className={inputClass}
            />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <button
                ref={rewrite}
                type="submit"
                name="intent"
                value={`write-${kind}`}
                disabled={unavailable !== undefined}
                onClick={(event) => {
                  // Retouched by hand, saved or not: asked before it is replaced.
                  if (text.edited || typed !== text.text) {
                    event.preventDefault();
                    setConfirming(true);
                  }
                }}
                className={secondary}
              >
                <RefreshCw aria-hidden="true" size={16} />
                {labels.rewrite}
              </button>
              <span className="text-sm text-muted">
                {unavailable ??
                  "Remplace le texte actuel, retouches comprises."}
              </span>
            </div>
          </div>
          <Modal
            open={confirming}
            onClose={() => setConfirming(false)}
            title={`${labels.rewrite} ?`}
            actions={
              <>
                <button
                  type="button"
                  data-autofocus
                  onClick={() => setConfirming(false)}
                  className={modalButtonClass}
                >
                  Garder mon texte
                </button>
                <button
                  type="submit"
                  name="intent"
                  value={`write-${kind}`}
                  onClick={() => setConfirming(false)}
                  className={modalPrimaryClass}
                >
                  Remplacer
                </button>
              </>
            }
          >
            Vous avez retouché ce texte à la main. Le nouveau texte le remplace,
            retouches comprises : rien n'en est gardé.
          </Modal>
          <FactsReport text={text} origins={origins} />
        </div>
      ) : null}

      {!written && !running ? (
        <div className="space-y-2">
          <p className="text-muted">{labels.none}</p>
          <button
            type="submit"
            name="intent"
            value={`write-${kind}`}
            disabled={unavailable !== undefined}
            onClick={() => showTab(kind)}
            className={secondary}
          >
            <PenLine aria-hidden="true" size={16} />
            {labels.write}
          </button>
          <p className="text-sm text-muted">
            {unavailable ??
              "La rédaction se fait en arrière-plan, depuis le Corpus, l'Annonce et le CV de cette Candidature. Vous pouvez quitter la page."}
          </p>
        </div>
      ) : null}
    </>
  );
}

/**
 * What the writing relied on, paragraph by paragraph (ADR 0017): the Faits cited, each
 * with the element of the Corpus it comes from. Read when the text was written; what is
 * retouched afterwards is no longer checked.
 */
function FactsReport({
  text,
  origins,
}: {
  text: TextState;
  origins: FactOrigins;
}) {
  const { facts, removed } = text.report;
  const cited = new Set(facts.flatMap((paragraph) => paragraph.facts)).size;
  return (
    <details className="rounded-xl px-3 py-2 shadow-[0_0_0_1px_var(--line)]">
      <summary className="min-h-7 cursor-pointer font-medium">
        Faits utilisés à la rédaction ({cited})
      </summary>
      <ul className="m-0 mt-2 list-none space-y-3 p-0 text-sm">
        {facts.map((paragraph) => (
          <li key={paragraph.text} className="space-y-1">
            <p className="m-0 text-ink">« {excerpt(paragraph.text)} »</p>
            <ul className="m-0 list-none space-y-1 p-0 pl-3">
              {paragraph.facts.map((path) => {
                const origin = origins[path];
                return (
                  <li key={path} className="text-muted">
                    {origin ? (
                      <>
                        <a
                          href={origin.href}
                          className="font-medium text-accent underline"
                        >
                          {origin.element}
                        </a>{" "}
                        : {excerpt(origin.text)}
                      </>
                    ) : (
                      `${path} (ce Fait n'est plus dans le Corpus)`
                    )}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
      {removed.length > 0 ? (
        <p className="m-0 mt-3 text-sm text-muted">
          {removed.length === 1
            ? "1 paragraphe proposé a été retiré"
            : `${removed.length} paragraphes proposés ont été retirés`}{" "}
          : rien ne les justifiait.
        </p>
      ) : null}
      <p className="m-0 mt-3 text-sm text-muted">
        Les autres paragraphes viennent de l'Annonce, de vos Précisions ou des
        formules d'usage. Relevé à la rédaction. Une phrase que vous retouchez
        n'est plus vérifiée.
      </p>
    </details>
  );
}

/** The start of a text, enough to recognise it. */
const excerpt = (text: string) =>
  text.length > 90 ? `${text.slice(0, 90).trimEnd()}…` : text;
