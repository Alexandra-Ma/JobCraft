"use client";

import { type ReactNode, useActionState } from "react";
import {
  type FieldErrors,
  type FormState,
  initialFormState,
} from "@/admin/form";
import { FormFooter } from "./fields";

export type EntryAction = (
  previous: FormState,
  formData: FormData,
) => Promise<FormState>;

/**
 * Le formulaire d'un élément du Corpus. Les champs sont remontés à chaque envoi avec la
 * saisie envoyée (ou enregistrée) : rien n'est perdu en cas d'erreur.
 */
export function EntryForm({
  action,
  initial,
  label,
  fields,
}: {
  action: EntryAction;
  initial: unknown;
  label: string;
  fields: (values: unknown, errors?: FieldErrors) => ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  return (
    <form
      action={formAction}
      // Les erreurs viennent du serveur, en français, à côté du champ fautif.
      noValidate
      aria-label={label}
      className="space-y-6"
    >
      <div key={state.submission} className="space-y-6">
        {fields(state.values ?? initial, state.errors)}
      </div>
      <FormFooter pending={pending} saved={state.saved} errors={state.errors} />
    </form>
  );
}
