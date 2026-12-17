"use client";

import { useActionState, useEffect, useState } from "react";
import type { AnnonceStatusState } from "@/admin/annonce-actions";
import { type ReasonedStatus, reasonMaxLength } from "@/corpus/annonce-moves";
import { inputClass } from "./fields";
import { Modal, modalButtonClass, modalPrimaryClass } from "./modal";
import { showToast } from "./toaster";

/** The Motif as typed in a dialog: a few words, never required. */
export function ReasonField({
  id,
  defaultValue = "",
  autoFocus = false,
}: {
  id: string;
  defaultValue?: string;
  /** Gets the focus when its dialog opens. */
  autoFocus?: boolean;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block font-medium text-ink">
        Motif (facultatif)
      </label>
      <textarea
        id={id}
        name="reason"
        rows={3}
        maxLength={reasonMaxLength}
        defaultValue={defaultValue}
        className={inputClass}
        {...(autoFocus ? { "data-autofocus": "" } : {})}
      />
    </div>
  );
}

const said: Record<ReasonedStatus, string> = {
  ecartee: "Écartée",
  "non-retenue": "Non retenue",
};

/**
 * When an Annonce was set aside or not kept, and its Motif if Alexandra noted one; to
 * note or correct it afterwards, in a dialog. The date is the one of the status.
 */
export function AnnonceReason({
  status,
  since,
  reason,
  action,
}: {
  status: ReasonedStatus;
  /** The day of the status, as shown: « 17 décembre 2026 ». */
  since: string;
  reason?: string;
  action: (
    previous: AnnonceStatusState,
    formData: FormData,
  ) => Promise<AnnonceStatusState>;
}) {
  const [state, formAction, pending] = useActionState(action, { count: 0 });
  // Each opening starts from the saved Motif, not from what was typed then given up.
  const [opening, setOpening] = useState({ open: false, count: 0 });
  const close = () => setOpening(({ count }) => ({ open: false, count }));
  useEffect(() => {
    if (state.done) showToast("success", state.done);
    if (state.error) showToast("error", state.error);
  }, [state]);
  // Done: the dialog closes with it.
  const [answered, setAnswered] = useState(state);
  if (state !== answered) {
    setAnswered(state);
    close();
  }

  return (
    <div className="space-y-1 rounded-xl bg-surface p-4 shadow-[0_0_0_1px_var(--line)]">
      <p className="m-0 whitespace-pre-wrap break-words">
        <span className="font-semibold text-ink">
          {said[status]} le {since}
        </span>
        {reason ? `\u00a0: ${reason}` : null}
      </p>
      {status === "non-retenue" ? (
        <p className="m-0 text-sm text-muted">C'est définitif.</p>
      ) : null}
      <button
        type="button"
        onClick={() =>
          setOpening(({ count }) => ({ open: true, count: count + 1 }))
        }
        className="inline-flex min-h-11 items-center font-medium text-accent underline-offset-2 hover:underline"
      >
        {reason ? "Modifier le Motif" : "Ajouter un Motif"}
      </button>
      <form action={formAction} aria-label="Motif de l'Annonce">
        <Modal
          open={opening.open}
          onClose={close}
          title={reason ? "Modifier le Motif" : "Ajouter un Motif"}
          actions={
            <>
              <button
                type="button"
                onClick={close}
                className={modalButtonClass}
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={pending}
                className={modalPrimaryClass}
              >
                {pending ? "Enregistrement…" : "Enregistrer le Motif"}
              </button>
            </>
          }
        >
          <p>
            Pourquoi cette Annonce est {said[status].toLowerCase()}. La date ne
            change pas.
          </p>
          <ReasonField
            key={opening.count}
            id="annonce-reason"
            {...(reason ? { defaultValue: reason } : {})}
            autoFocus
          />
        </Modal>
      </form>
    </div>
  );
}
