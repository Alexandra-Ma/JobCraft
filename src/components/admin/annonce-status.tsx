"use client";

import { useActionState, useEffect, useState } from "react";
import type { AnnonceStatusState } from "@/admin/annonce-actions";
import { isReasoned, manualMoves } from "@/corpus/annonce-moves";
import type { AnnonceStatus } from "@/corpus/annonce-store";
import { ReasonField } from "./annonce-reason";
import {
  Modal,
  modalButtonClass,
  modalDangerClass,
  modalPrimaryClass,
} from "./modal";
import { showToast } from "./toaster";

const buttonClass =
  "inline-flex min-h-11 items-center rounded-full bg-surface px-5 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-60";

/**
 * The statuses asked in a dialog: the final ones, confirmed once what they mean is said
 * again; « écartée », for its Motif.
 */
const asked = {
  ecartee: {
    button: "Écarter…",
    title: "Écarter cette Annonce ?",
    text: "Elle est mise de côté pour l'instant : vous pourrez la reprendre.",
    confirm: "Écarter",
  },
  "non-retenue": {
    button: "Non retenue…",
    title: "Déclarer cette Annonce non retenue ?",
    text: "Elle ne correspond pas à votre recherche. C'est définitif : elle ne pourra plus être reprise, et ne s'affichera plus dans la liste par défaut.",
    confirm: "Non retenue",
  },
  expiree: {
    button: "Expirée…",
    title: "Déclarer cette Annonce expirée ?",
    text: "L'offre n'est plus ouverte. C'est définitif : elle ne pourra plus être reprise, et ne s'affichera plus dans la liste par défaut.",
    confirm: "Expirée",
  },
} as const;

type AskedStatus = keyof typeof asked;

const isAsked = (status: AnnonceStatus): status is AskedStatus =>
  status in asked;

/**
 * What the status of an Annonce leaves to do, when there is nothing to press. An
 * Annonce not kept says it with its Motif (`AnnonceReason`).
 */
const settled: Partial<Record<AnnonceStatus, string>> = {
  retenue: "Retenue : elle a sa Candidature.",
  expiree: "Expirée : c'est définitif.",
};

/**
 * The status buttons of an Annonce (ADR 0009): « Reprendre » at once; « Écarter » and
 * « Non retenue » after a dialog that takes a Motif; « Expirée » after a dialog too,
 * since, like « Non retenue », there is no way back.
 */
export function AnnonceStatusButtons({
  status,
  action,
}: {
  status: AnnonceStatus;
  action: (
    previous: AnnonceStatusState,
    formData: FormData,
  ) => Promise<AnnonceStatusState>;
}) {
  const [state, formAction, pending] = useActionState(action, { count: 0 });
  const [chosen, setChosen] = useState<AskedStatus | null>(null);
  useEffect(() => {
    if (state.done) showToast("success", state.done);
    if (state.error) showToast("error", state.error);
  }, [state]);
  // Done: the dialog closes with it.
  const [answered, setAnswered] = useState(state);
  if (state !== answered) {
    setAnswered(state);
    setChosen(null);
  }

  const moves = manualMoves[status];
  if (moves.length === 0) {
    return settled[status] ? (
      <p className="text-sm text-muted">{settled[status]}</p>
    ) : null;
  }
  const dialog = chosen ? asked[chosen] : undefined;
  // Set aside, an Annonce can be taken back: nothing to warn about, the Motif first.
  const harmless = chosen === "ecartee";

  return (
    <form
      action={formAction}
      aria-label="Statut de l'Annonce"
      className="flex flex-wrap gap-2"
    >
      {moves.includes("a-traiter") ? (
        <button
          type="submit"
          name="status"
          value="a-traiter"
          disabled={pending}
          className={buttonClass}
        >
          Reprendre
        </button>
      ) : null}
      {moves.filter(isAsked).map((move) => (
        <button
          key={move}
          type="button"
          disabled={pending}
          onClick={() => setChosen(move)}
          className={buttonClass}
        >
          {asked[move].button}
        </button>
      ))}

      <Modal
        open={dialog !== undefined}
        onClose={() => setChosen(null)}
        title={dialog?.title ?? ""}
        actions={
          <>
            {/* Inside the form: this one submits it. */}
            <button
              type="submit"
              name="status"
              value={chosen ?? ""}
              disabled={pending}
              className={harmless ? modalPrimaryClass : modalDangerClass}
            >
              {pending ? "Enregistrement…" : dialog?.confirm}
            </button>
            <button
              type="button"
              {...(harmless ? {} : { "data-autofocus": "" })}
              onClick={() => setChosen(null)}
              className={harmless ? modalButtonClass : modalPrimaryClass}
            >
              Annuler
            </button>
          </>
        }
      >
        <p>{dialog?.text}</p>
        {chosen && isReasoned(chosen) ? (
          <ReasonField id="annonce-status-reason" autoFocus={harmless} />
        ) : null}
      </Modal>
    </form>
  );
}
