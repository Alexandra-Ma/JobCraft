"use client";

import Link from "next/link";
import { type ReactNode, useActionState, useEffect, useState } from "react";
import type { DeleteState } from "@/admin/collection-actions";
import type { Usage } from "@/admin/usages";
import {
  Modal,
  modalButtonClass,
  modalDangerClass,
  modalPrimaryClass,
} from "./modal";
import { showToast } from "./toaster";

/**
 * Supprimer un élément : s'il est encore utilisé, on dit par quoi (avec un lien vers
 * chacun) au lieu de demander confirmation ; sinon, on confirme avant de supprimer.
 * Le serveur revérifie : un usage apparu entre-temps donne le même message.
 */
export function DeleteForm({
  action,
  name,
  usages,
  consequence = "C'est définitif : l'élément disparaît du site et du Backoffice.",
  trigger,
}: {
  action: () => Promise<DeleteState>;
  /** L'élément, dans les phrases (« cette Expérience »). */
  name: string;
  /** What uses the element, as the page was rendered. */
  usages: Usage[];
  /** What deleting means, when it is not « gone from the site and the Backoffice ». */
  consequence?: string;
  /** What asks to delete, in place of the button at the foot of the page: a menu. */
  trigger?: (ask: () => void) => ReactNode;
}) {
  const [state, formAction, pending] = useActionState<DeleteState>(action, {});
  const [asked, setAsked] = useState<"confirm" | "blocked" | null>(null);
  // A refusal from the server opens the « impossible » dialog, with its usages.
  const [answered, setAnswered] = useState(state);
  if (state !== answered) {
    setAnswered(state);
    setAsked(state.usages ? "blocked" : null);
  }

  // A success goes back to the list, which tells it; a failure is told here.
  useEffect(() => {
    if (state.error) showToast("error", state.error);
  }, [state]);
  const blockers = state.usages ?? usages;
  const ask = () => setAsked(usages.length > 0 ? "blocked" : "confirm");

  return (
    <form
      action={formAction}
      className={trigger ? undefined : "border-t border-line-soft pt-6"}
    >
      {trigger ? (
        trigger(ask)
      ) : (
        <button
          type="button"
          onClick={ask}
          className="min-h-11 rounded-full bg-surface px-5 text-sm font-medium text-error shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
        >
          Supprimer {name}
        </button>
      )}

      <Modal
        open={asked === "confirm"}
        onClose={() => setAsked(null)}
        // A non-breaking space before « ? », as French typography wants.
        title={`Supprimer ${name}\u00a0?`}
        actions={
          <>
            {/* Inside the form: this one submits it. */}
            <button
              type="submit"
              disabled={pending}
              className={modalDangerClass}
            >
              {pending ? "Suppression…" : "Supprimer"}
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
        <p>{consequence}</p>
      </Modal>

      <Modal
        open={asked === "blocked"}
        onClose={() => setAsked(null)}
        title="Suppression impossible"
        actions={
          <button
            type="button"
            data-autofocus
            onClick={() => setAsked(null)}
            className={modalButtonClass}
          >
            Fermer
          </button>
        }
      >
        <p>
          Ces éléments utilisent encore {name}. Modifiez-les d'abord, puis
          réessayez.
        </p>
        <ul className="m-0 list-disc space-y-1 pl-5">
          {blockers.map(({ label, href }) => (
            <li key={href}>
              <Link
                href={href}
                onClick={() => setAsked(null)}
                className="font-medium text-accent"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </Modal>
    </form>
  );
}
