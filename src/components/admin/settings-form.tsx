"use client";

import { valueAt } from "@/admin/form";
import { type EntryAction, EntryForm } from "./entry-form";
import { TextField } from "./fields";

/** The Réglages of the Backoffice (ticket 09), saved explicitly like the rest. */
export function SettingsForm({
  action,
  initial,
}: {
  action: EntryAction;
  initial: { relanceThreshold: string };
}) {
  return (
    <EntryForm
      action={action}
      initial={initial}
      label="Réglages"
      languages={false}
      savedMessage="Réglages enregistrés."
      fields={(values, errors) => (
        <TextField
          name="relanceThreshold"
          label="Seuil de relance, en jours"
          hint="Une Candidature envoyée ou relancée, sans nouvelle depuis ce nombre de jours, est à relancer. De 1 à 60 jours ; 7 par défaut."
          defaultValue={valueAt(values, "relanceThreshold")}
          errors={errors}
          inputMode="numeric"
          required
        />
      )}
    />
  );
}
