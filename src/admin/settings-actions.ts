"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { settingsStore } from "@/corpus/settings-store";
import { type FormState, formToObject } from "./form";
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
