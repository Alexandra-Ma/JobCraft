"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import {
  maxModelLetter,
  maxWritingInstructions,
  settingsStore,
} from "@/corpus/settings-store";
import { type FormState, formToObject, savedLineBreaks } from "./form";
import { requireSession } from "./session";

const formSchema = z.object({
  relanceThreshold: z.coerce
    .number("Un nombre de jours.")
    .int("Un nombre entier de jours.")
    .min(1, "Au moins 1 jour.")
    .max(60, "Au plus 60 jours."),
});

/** Saves the Réglages of the Backoffice (ticket 09): the follow-up threshold. */
export async function saveSettingsAction(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireSession();
  const submission = previous.submission + 1;
  const values = formToObject(formData);
  const parsed = formSchema.safeParse(values);
  if (!parsed.success) {
    // The messages of the schema, as written: they say the limits.
    return {
      submission,
      values,
      errors: Object.fromEntries(
        parsed.error.issues.map((issue) => [
          String(issue.path[0] ?? ""),
          issue.message,
        ]),
      ),
    };
  }
  const saved = settingsStore().save(parsed.data);
  refresh();
  return {
    submission,
    values: { relanceThreshold: String(saved.relanceThreshold) },
    saved: true,
  };
}

const letterFields = [
  {
    name: "writingInstructions",
    max: maxWritingInstructions,
    label: "Les Consignes de rédaction",
  },
  { name: "modelLetter1", max: maxModelLetter, label: "La Lettre modèle 1" },
  { name: "modelLetter2", max: maxModelLetter, label: "La Lettre modèle 2" },
] as const;

/**
 * Saves the « Lettres » of the Réglages: the Consignes de rédaction and the Lettres
 * modèles, for the letters and messages written from now on. A text too long is
 * refused beside its field, with its length: nothing is cut.
 */
export async function saveLetterSettingsAction(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireSession();
  const submission = previous.submission + 1;
  const values = Object.fromEntries(
    letterFields.map(({ name }) => {
      const raw = formData.get(name);
      return [name, typeof raw === "string" ? savedLineBreaks(raw.trim()) : ""];
    }),
  );
  const errors = Object.fromEntries(
    letterFields.flatMap(({ name, max, label }) => {
      const length = values[name]?.length ?? 0;
      return length > max
        ? [
            [
              name,
              `${label} ${name === "writingInstructions" ? "font" : "fait"} ${length.toLocaleString("fr-FR")} caractères : ${max.toLocaleString("fr-FR")} au plus.`,
            ],
          ]
        : [];
    }),
  );
  if (Object.keys(errors).length > 0) return { submission, values, errors };
  settingsStore().save(values);
  refresh();
  return { submission, values, saved: true };
}
