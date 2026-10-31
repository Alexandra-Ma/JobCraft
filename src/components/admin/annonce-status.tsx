"use client";

import { useActionState, useEffect, useState } from "react";
import type { AnnonceStatusState } from "@/admin/annonce-actions";
import { manualMoves } from "@/corpus/annonce-moves";
import type { AnnonceStatus } from "@/corpus/annonce-store";
import { Modal, modalDangerClass, modalPrimaryClass } from "./modal";
import { showToast } from "./toaster";

const buttonClass =
  "inline-flex min-h-11 items-center rounded-full bg-surface px-5 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-60";

/** The final statuses, each confirmed in a dialog: what it means, said once more. */
const final = {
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

type FinalStatus = keyof typeof final;

const isFinal = (status: AnnonceStatus): status is FinalStatus =>
  status in final;

/** What the status of an Annonce leaves to do, when there is nothing to press. */
const settled: Partial<Record<AnnonceStatus, string>> = {
  retenue: "Retenue : elle a sa Candidature.",
  "non-retenue": "Non retenue : c'est définitif.",
  expiree: "Expirée : c'est définitif.",
};

/**
 * The status buttons of an Annonce (ADR 0009): « Écarter » or « Reprendre » at once;
 * « Non retenue » and « Expirée » after a dialog, since there is no way back.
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
  const [asked, setAsked] = useState<FinalStatus | null>(null);
  useEffect(() => {
    if (state.done) showToast("success", state.done);
    if (state.error) showToast("error", state.error);
  }, [state]);
  // Done: the dialog closes with it.
  const [answered, setAnswered] = useState(state);
  if (state !== answered) {
    setAnswered(state);
    setAsked(null);
  }

  const moves = manualMoves[status];
  if (moves.length === 0) {
    return settled[status] ? (
      <p className="text-sm text-muted">{settled[status]}</p>
    ) : null;
  }
  const dialog = asked ? final[asked] : undefined;

  return (
    <form
      action={formAction}
      aria-label="Statut de l'Annonce"
      className="flex flex-wrap gap-2"
    >
      {moves.includes("ecartee") ? (
        <button
          type="submit"
          name="status"
          value="ecartee"
          disabled={pending}
          className={buttonClass}
        >
          Écarter
        </button>
      ) : null}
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
      {moves.filter(isFinal).map((move) => (
        <button
          key={move}
          type="button"
          disabled={pending}
          onClick={() => setAsked(move)}
          className={buttonClass}
        >
          {final[move].button}
        </button>
      ))}

      <Modal
        open={dialog !== undefined}
        onClose={() => setAsked(null)}
        title={dialog?.title ?? ""}
        actions={
          <>
            {/* Inside the form: this one submits it. */}
            <button
              type="submit"
              name="status"
              value={asked ?? ""}
              disabled={pending}
              className={modalDangerClass}
            >
              {pending ? "Enregistrement…" : dialog?.confirm}
            </button>
            <button
              type="button"
              data-autofocus
              onClick={() => setAsked(null)}
              className={modalPrimaryClass}
            >
              Annuler
            </button>
          </>
        }
      >
        <p>{dialog?.text}</p>
      </Modal>
    </form>
  );
}
