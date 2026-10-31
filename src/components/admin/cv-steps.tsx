"use client";

import { Copy, Lock, Send } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import type { CvStepState } from "@/admin/cv-actions";
import { valueAt } from "@/admin/form";
import { type EntryAction, EntryForm } from "./entry-form";
import { TextField } from "./fields";
import { Modal, modalButtonClass, modalPrimaryClass } from "./modal";
import { showToast } from "./toaster";
import { unsavedChanges } from "./unsaved-changes";

const buttonClass =
  "inline-flex min-h-11 items-center gap-2 rounded-full px-5 font-medium disabled:opacity-60";
const primaryClass = `${buttonClass} bg-brand font-semibold text-white hover:bg-brand-hover`;
const secondaryClass = `${buttonClass} bg-surface text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral`;

/** A failure is told here; a success opens the CV, whose page tells it. */
function useStep(action: () => Promise<CvStepState>) {
  const [state, formAction, pending] = useActionState<CvStepState>(action, {});
  useEffect(() => {
    if (state.error) showToast("error", state.error);
  }, [state]);
  return { formAction, pending };
}

/**
 * « Figer » a draft CV (ticket 08), after confirming: it is final. With changes not
 * saved yet, it says to save them first, since the saved version is the one frozen.
 * `apply`: « Figer et créer la Candidature » (ticket 06), the same step, then the
 * creation of its Candidature.
 */
export function FreezeForm({
  action,
  apply = false,
}: {
  action: () => Promise<CvStepState>;
  apply?: boolean;
}) {
  const { formAction, pending } = useStep(action);
  const [asked, setAsked] = useState<"confirm" | "unsaved" | null>(null);
  return (
    <form action={formAction}>
      <button
        type="button"
        onClick={() => setAsked(unsavedChanges() > 0 ? "unsaved" : "confirm")}
        className={apply ? secondaryClass : primaryClass}
      >
        {apply ? (
          <Send aria-hidden="true" size={16} />
        ) : (
          <Lock aria-hidden="true" size={16} />
        )}
        {apply ? "Figer et créer la Candidature" : "Figer ce CV"}
      </button>

      <Modal
        open={asked === "confirm"}
        onClose={() => setAsked(null)}
        title={"Figer ce CV ?"}
        actions={
          <>
            {/* Inside the form: this one submits it. */}
            <button
              type="submit"
              disabled={pending}
              className={modalPrimaryClass}
            >
              {pending ? "Enregistrement…" : "Figer"}
            </button>
            <button
              type="button"
              data-autofocus
              onClick={() => setAsked(null)}
              className={modalButtonClass}
            >
              Annuler
            </button>
          </>
        }
      >
        <p>
          Son contenu ne se modifiera plus : le PDF et le DOCX sont enregistrés
          tels quels. Vous pourrez le dupliquer pour le réutiliser.
          {apply ? " Vous créerez ensuite sa Candidature, envoyée." : ""}
        </p>
      </Modal>

      <Modal
        open={asked === "unsaved"}
        onClose={() => setAsked(null)}
        title="Modifications non enregistrées"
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
          C'est la version enregistrée qui est figée : enregistrez d'abord vos
          modifications, ou annulez-les.
        </p>
      </Modal>
    </form>
  );
}

/** « Dupliquer » a frozen CV (ticket 08): a new draft, opened at once. */
export function DuplicateForm({
  action,
}: {
  action: () => Promise<CvStepState>;
}) {
  const { formAction, pending } = useStep(action);
  return (
    <form action={formAction}>
      <button type="submit" disabled={pending} className={secondaryClass}>
        <Copy aria-hidden="true" size={16} />
        {pending ? "Duplication…" : "Dupliquer"}
      </button>
    </form>
  );
}

/** A frozen CV's name: a private label, the one thing that still changes. */
export function CvNameForm({
  action,
  name,
}: {
  action: EntryAction;
  name: string;
}) {
  return (
    <EntryForm
      action={action}
      initial={{ name }}
      label="Nom du CV"
      languages={false}
      savedMessage="Enregistré."
      fields={(values, errors) => (
        <TextField
          name="name"
          label="Nom du CV"
          hint="Privé : il n'apparaît jamais dans le CV."
          defaultValue={valueAt(values, "name")}
          errors={errors}
          required
        />
      )}
    />
  );
}
