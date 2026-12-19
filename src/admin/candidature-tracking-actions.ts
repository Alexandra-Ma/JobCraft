"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  type ChangeRefusal,
  type CvChangeRefusal,
  candidatureLabel,
  candidatureStatuses,
  candidatureStatusLabels,
  candidatureStore,
  parisToday,
} from "@/corpus/candidature-store";
import { cvsDir } from "@/corpus/cv-files";
import { cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import { freezeCv } from "@/generator/freeze";
import type { DeleteState } from "./collection-actions";
import { type FormState, formToObject, savedLineBreaks } from "./form";
import { candidaturesPath } from "./sections";
import { requireSession } from "./session";
import { doneParams } from "./usages";

/**
 * What a change of status or a Relance says back (ticket 07): done, with its event to
 * undo it for a few seconds, or refused.
 */
export type ChangeState = {
  count: number;
  done?: { message: string; eventId: number };
  error?: string;
};

const refusals: Record<ChangeRefusal, string> = {
  unknown: "Cette Candidature n'existe plus.",
  same: "La Candidature a déjà ce statut.",
  "cv-draft":
    "Son CV est un brouillon : figez-le d'abord (« Figer le CV et marquer… » sur sa page).",
  "not-sent": "Seule une Candidature envoyée se relance.",
};

const cvRefusals: Record<CvChangeRefusal, string> = {
  unknown: "Cette Candidature n'existe plus.",
  same: "C'est déjà son CV.",
  "cv-unknown": "Ce CV n'existe plus.",
  sent: "Cette Candidature est partie\u00a0: son CV ne change plus. Repassez-la à «\u00a0à envoyer\u00a0» pour le corriger.",
};

const changeSchema = z.object({
  status: z.enum(candidatureStatuses),
  declaredAt: z.iso.date(),
  freeze: z.enum(["", "1"]).default(""),
});

/** The declared date of a form, today when left empty. */
const declared = (value: FormDataEntryValue | null) =>
  typeof value === "string" && value !== "" ? value : parisToday();

/**
 * Freezes the draft CV of a Candidature before it is marked sent (« Figer le CV et
 * marquer… »): what was sent is what the link shows. Why it could not, if so.
 */
async function freezeCvOf(candidatureId: number): Promise<string | undefined> {
  const cv = candidatureStore().get(candidatureId)?.cv;
  if (!cv || cv.frozen) return undefined;
  try {
    const frozen = await freezeCv(
      cvStore(),
      cv.id,
      corpusStore().readComplete(),
      cvsDir(),
    );
    return frozen
      ? undefined
      : "Ce CV ne se fige pas encore : il n'est pas rédigé.";
  } catch (error) {
    console.error(error);
    return "Les fichiers du CV n'ont pas pu être enregistrés : rien n'a changé.";
  }
}

/**
 * Moves a Candidature to a status on a declared date (today by default), from its page
 * or the Liste. With `freeze`, its draft CV is frozen first.
 */
export async function changeStatusAction(
  candidatureId: number,
  previous: ChangeState,
  formData: FormData,
): Promise<ChangeState> {
  await requireSession();
  const count = previous.count + 1;
  const parsed = changeSchema.safeParse({
    status: formData.get("status"),
    declaredAt: declared(formData.get("declaredAt")),
    freeze: formData.get("freeze") ?? "",
  });
  if (!parsed.success) {
    return { count, error: "Choisissez un statut et une date valides." };
  }
  const { status, declaredAt, freeze } = parsed.data;
  if (freeze === "1" && status !== "a-envoyer") {
    const failed = await freezeCvOf(candidatureId);
    if (failed) return { count, error: failed };
  }
  const result = candidatureStore().setStatus(
    candidatureId,
    status,
    declaredAt,
  );
  if (!result.ok) return { count, error: refusals[result.refusal] };
  refresh();
  return {
    count,
    done: {
      message:
        status === "relancee"
          ? "Relance enregistrée."
          : `Statut changé : ${candidatureStatusLabels[status]}.`,
      eventId: result.eventId,
    },
  };
}

/** « Relancer »: one Relance more, on a declared date (today by default). */
export async function relanceAction(
  candidatureId: number,
  previous: ChangeState,
  formData: FormData,
): Promise<ChangeState> {
  await requireSession();
  const count = previous.count + 1;
  const declaredAt = declared(formData.get("relanceAt"));
  if (!z.iso.date().safeParse(declaredAt).success) {
    return { count, error: "Une date au format jj/mm/aaaa." };
  }
  const result = candidatureStore().relance(candidatureId, declaredAt);
  if (!result.ok) return { count, error: refusals[result.refusal] };
  refresh();
  return {
    count,
    done: { message: "Relance enregistrée.", eventId: result.eventId },
  };
}

/** Undoes a change clicked by mistake, within a few seconds (ADR 0006). */
export async function undoChangeAction(
  eventId: number,
): Promise<{ ok: boolean }> {
  await requireSession();
  const ok = candidatureStore().undo(eventId);
  if (ok) refresh();
  return { ok };
}

/** What the change of CV says back. */
export type CvChangeState = { count: number; done?: string; error?: string };

/** Changes the CV of a Candidature, or takes it away. */
export async function changeCvAction(
  candidatureId: number,
  previous: CvChangeState,
  formData: FormData,
): Promise<CvChangeState> {
  await requireSession();
  const count = previous.count + 1;
  const value = formData.get("cv");
  const cvId =
    typeof value === "string" && /^\d+$/.test(value)
      ? Number(value)
      : undefined;
  const result = candidatureStore().changeCv(candidatureId, cvId);
  if (!result.ok) return { count, error: cvRefusals[result.refusal] };
  refresh();
  return { count, done: cvId === undefined ? "CV retiré." : "CV changé." };
}

/** Saves the free notes of a Candidature. */
export async function saveNotesAction(
  candidatureId: number,
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireSession();
  const submission = previous.submission + 1;
  const raw = formData.get("notes");
  const notes = typeof raw === "string" ? savedLineBreaks(raw.trim()) : "";
  if (!candidatureStore().saveNotes(candidatureId, notes)) {
    return {
      submission,
      values: formToObject(formData),
      errors: { "": "Cette Candidature n'existe plus." },
    };
  }
  refresh();
  return { submission, values: { notes }, saved: true };
}

/** Deletes a Candidature, for good; back to the Liste, which tells it. */
export async function deleteCandidatureAction(
  candidatureId: number,
): Promise<DeleteState> {
  await requireSession();
  const store = candidatureStore();
  const row = store.get(candidatureId);
  if (!row) redirect(candidaturesPath);
  if (!store.remove(candidatureId)) {
    return {
      error: `La suppression de « ${candidatureLabel(row)} » a échoué : rien n'a changé.`,
    };
  }
  refresh();
  redirect(
    `${candidaturesPath}?${doneParams.deleted}=${encodeURIComponent(candidatureLabel(row))}`,
  );
}
