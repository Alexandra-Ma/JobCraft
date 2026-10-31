"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { annonceStore } from "@/corpus/annonce-store";
import { annonceSchema } from "@/generator/cv";
import { type FormState, fieldErrors, formToObject } from "./form";
import { requireSession } from "./session";

/**
 * What can be corrected of a saved Annonce; an empty optional field is a field left
 * out (the job is required, and says so).
 */
const changesSchema = z.preprocess(
  (values) =>
    typeof values === "object" && values !== null
      ? Object.fromEntries(
          Object.entries(values).filter(
            ([name, value]) =>
              name === "title" ||
              typeof value !== "string" ||
              value.trim() !== "",
          ),
        )
      : values,
  annonceSchema.pick({
    title: true,
    company: true,
    url: true,
    plateforme: true,
    postedAt: true,
  }),
);

/**
 * Corrects the job, company, date, link or Plateforme of an Annonce, never its text.
 * A link can be another Annonce's only if it is the same: refused otherwise.
 */
export async function updateAnnonceAction(
  annonceId: number,
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireSession();
  const submission = previous.submission + 1;
  const values = formToObject(formData);
  const parsed = changesSchema.safeParse(values);
  if (!parsed.success) {
    return { submission, values, errors: fieldErrors(parsed.error, []) };
  }
  const store = annonceStore();
  const { url } = parsed.data;
  const other = url ? store.withLink(url) : undefined;
  if (other && other.id !== annonceId) {
    return {
      submission,
      values,
      errors: {
        url: "Ce lien est déjà celui d'une autre Annonce.",
      },
    };
  }
  if (!store.update(annonceId, parsed.data)) {
    return {
      submission,
      values,
      errors: { "": "Cette Annonce n'existe plus." },
    };
  }
  refresh();
  return {
    submission,
    values: {
      ...values,
      // As saved: the Plateforme by its known name.
      plateforme: store.get(annonceId)?.annonce.plateforme ?? "",
    },
    saved: true,
  };
}
