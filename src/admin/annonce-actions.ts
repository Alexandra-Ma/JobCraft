"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { reasonMaxLength } from "@/corpus/annonce-moves";
import {
  type AnnonceStatus,
  annonceStatuses,
  annonceStore,
} from "@/corpus/annonce-store";
import { annonceSchema } from "@/generator/cv";
import type { DeleteState } from "./collection-actions";
import { type FormState, fieldErrors, formToObject } from "./form";
import { annoncesPath } from "./sections";
import { requireSession } from "./session";
import { annonceUsagesOf, doneParams } from "./usages";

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
    deadline: true,
  }),
);

/** The text as typed in a form, its line breaks as saved (a browser sends `\r\n`). */
const textSchema = z.preprocess(
  (text) => (typeof text === "string" ? text.replaceAll("\r\n", "\n") : text),
  annonceSchema.shape.text.optional(),
);

/**
 * Corrects the job, company, date, link, Plateforme or text of an Annonce (ADR 0015).
 * A link can be another Annonce's only if it is the same: refused otherwise. A text
 * cannot be emptied; an Annonce imported from a CSV may stay without one.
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
  const text = textSchema.safeParse(values.text);
  const store = annonceStore();
  if (
    !text.success ||
    (text.data === undefined && store.get(annonceId)?.archived)
  ) {
    return {
      submission,
      values,
      errors: { text: "Le texte de l'Annonce est obligatoire." },
    };
  }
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
  if (
    !store.update(annonceId, {
      ...parsed.data,
      ...(text.data === undefined ? {} : { text: text.data }),
    })
  ) {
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
      // As saved: the Plateforme by its known name, the text with its line breaks.
      plateforme: store.get(annonceId)?.annonce.plateforme ?? "",
      text: text.data ?? "",
    },
    saved: true,
  };
}

/** The outcome of a change of status, told by a toast; `count` tells each one apart. */
export type AnnonceStatusState = {
  count: number;
  done?: string;
  error?: string;
};

const moved: Partial<Record<AnnonceStatus, string>> = {
  "a-traiter": "Annonce reprise\u00a0: à traiter.",
  ecartee: "Annonce écartée\u00a0: reprenez-la quand vous voudrez.",
  "non-retenue": "Annonce déclarée non retenue.",
  expiree: "Annonce déclarée expirée.",
};

/** A Motif as typed: a few words, or nothing. */
const reasonSchema = z
  .string()
  .trim()
  .max(reasonMaxLength)
  .transform((reason) => (reason === "" ? undefined : reason));

const reasonTooLong = `Un Motif fait ${reasonMaxLength} caractères au plus.`;

const reasonOf = (formData: FormData) =>
  reasonSchema.safeParse(formData.get("reason") ?? "");

/**
 * Moves an Annonce to the status of the button pressed, if allowed from where it
 * stands (ADR 0009): « retenue » comes with a Candidature only, a dead status is final.
 * With its Motif, if one was typed, for an Annonce set aside or not kept.
 */
export async function setAnnonceStatusAction(
  annonceId: number,
  previous: AnnonceStatusState,
  formData: FormData,
): Promise<AnnonceStatusState> {
  await requireSession();
  const count = previous.count + 1;
  const status = z.enum(annonceStatuses).safeParse(formData.get("status"));
  const done = status.success ? moved[status.data] : undefined;
  const reason = reasonOf(formData);
  if (!reason.success) return { count, error: reasonTooLong };
  if (
    !status.success ||
    !done ||
    !annonceStore().setStatus(annonceId, status.data, reason.data)
  ) {
    return {
      count,
      error:
        "Ce changement de statut n'est pas possible\u00a0: l'Annonce a peut-être changé entre-temps. Rechargez la page.",
    };
  }
  refresh();
  return { count, done };
}

/**
 * Notes, corrects or removes the Motif of an Annonce set aside or not kept; the date
 * of its status stays.
 */
export async function setAnnonceReasonAction(
  annonceId: number,
  previous: AnnonceStatusState,
  formData: FormData,
): Promise<AnnonceStatusState> {
  await requireSession();
  const count = previous.count + 1;
  const reason = reasonOf(formData);
  if (!reason.success) return { count, error: reasonTooLong };
  if (!annonceStore().setStatusReason(annonceId, reason.data)) {
    return {
      count,
      error:
        "Ce Motif n'a pas pu être enregistré\u00a0: l'Annonce a peut-être changé de statut entre-temps. Rechargez la page.",
    };
  }
  refresh();
  return {
    count,
    done: reason.data === undefined ? "Motif retiré." : "Motif enregistré.",
  };
}

/**
 * Deletes an Annonce no CV refers to (an Annonce typed by mistake or twice), then back
 * to the list, which tells it.
 */
export async function deleteAnnonceAction(
  annonceId: number,
): Promise<DeleteState> {
  await requireSession();
  const store = annonceStore();
  const row = store.get(annonceId);
  if (!row) redirect(annoncesPath);
  // The page already showed what uses it; checked again, it may have changed since.
  const usages = annonceUsagesOf(row);
  if (usages.length > 0) return { usages };
  if (!store.remove(annonceId)) {
    return {
      error: `La suppression de «\u00a0${row.annonce.title}\u00a0» a échoué\u00a0: rien n'a changé.`,
    };
  }
  refresh();
  redirect(
    `${annoncesPath}?${doneParams.deleted}=${encodeURIComponent(row.annonce.title)}`,
  );
}
