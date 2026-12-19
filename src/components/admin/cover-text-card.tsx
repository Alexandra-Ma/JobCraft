"use client";

import { PenLine } from "lucide-react";
import { useEffect, useState } from "react";
import { type FieldErrors, valueAt } from "@/admin/form";
import type { CoverTextRow } from "@/corpus/cover-text-store";
import { missingOf, passages } from "@/generator/passages";
import { useCoverTextView } from "./cover-text-context";
import { type EntryAction, EntryForm } from "./entry-form";
import { TextField } from "./fields";

const secondary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-surface px-5 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-60";

const note = "rounded-lg bg-accent-soft px-3 py-2 text-sm text-ink";

/** The length a message aims at (`docs/regles-lettre.md`). */
const aimed = "visé : 600 à 1\u00a0000";

export type MessageState = Pick<CoverTextRow, "text" | "generation" | "error">;

/**
 * « Lettre et message » of a Candidature still to send: its Précisions, then its
 * Message d'accompagnement, written on demand in the background and edited by hand.
 * One form: « Rédiger le message » saves the Précisions it writes from.
 */
export function CoverTextCard({
  action,
  cancel,
  precisions,
  message,
  unavailable,
}: {
  action: EntryAction;
  cancel: () => Promise<void>;
  precisions: string;
  message: MessageState | undefined;
  /** Why no text can be written, when no Provider is configured. */
  unavailable: string | undefined;
}) {
  const written = message !== undefined && message.text !== "";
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
        key={message?.generation ?? "none"}
        action={action}
        initial={{ precisions, ...(written ? { message: message.text } : {}) }}
        label="Lettre et message"
        languages={false}
        savedMessage="Lettre et message : enregistré."
        fields={(values, errors) => (
          <Fields
            values={values}
            errors={errors}
            cancel={cancel}
            message={message}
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
  message,
  unavailable,
}: {
  values: unknown;
  errors: FieldErrors | undefined;
  cancel: () => Promise<void>;
  message: MessageState | undefined;
  unavailable: string | undefined;
}) {
  const { showTab, typeMessage } = useCoverTextView();
  const [precisions, setPrecisions] = useState(valueAt(values, "precisions"));
  const written = message !== undefined && message.text !== "";
  const shown = valueAt(values, "message");
  const [text, setText] = useState(shown);
  // The preview shows what this field holds, from its first display (a saved text, or
  // the saved one back after « Annuler les modifications »).
  useEffect(() => {
    typeMessage(written ? shown : null);
    return () => typeMessage(null);
  }, [typeMessage, written, shown]);
  const left = passages(text);
  const running = message?.generation === "running";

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
      {precisions.trim() === "" && !written ? (
        <p className={note}>
          Sans Précisions, la motivation sera un Passage à compléter : rien
          n'est inventé à votre place.
        </p>
      ) : null}

      {running ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <output className="font-medium">
            Rédaction du message en cours…
          </output>
          <button type="submit" formAction={cancel} className={secondary}>
            Annuler la rédaction
          </button>
        </div>
      ) : null}

      {!running && message?.generation === "failed" ? (
        <p className="text-sm text-error">
          La rédaction du message a échoué
          {message.error ? ` : ${message.error}` : "."}
        </p>
      ) : null}
      {!running && message?.generation === "cancelled" && !written ? (
        <p className="text-sm text-muted">
          La rédaction du message a été annulée.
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
            name="message"
            label="Message d'accompagnement"
            defaultValue={shown}
            errors={errors}
            multiline
            rows={12}
            onInput={(value) => {
              setText(value);
              typeMessage(value);
            }}
          />
          <p className="text-sm text-muted tabular-nums">
            {text.length.toLocaleString("fr-FR")} caractère
            {text.length > 1 ? "s" : ""} ({aimed})
          </p>
        </div>
      ) : null}

      {!written && !running ? (
        <div className="space-y-2">
          <button
            type="submit"
            name="intent"
            value="write-message"
            disabled={unavailable !== undefined}
            onClick={() => showTab("message")}
            className={secondary}
          >
            <PenLine aria-hidden="true" size={16} />
            Rédiger le message
          </button>
          {unavailable ? (
            <p className="text-sm text-muted">{unavailable}</p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
