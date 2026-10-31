"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  type CreateRefusal,
  candidatureLabel,
  candidatureStore,
  firstStatuses,
} from "@/corpus/candidature-store";
import { cvsDir } from "@/corpus/cv-files";
import { cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import { freezeCv } from "@/generator/freeze";
import { candidaturesPath } from "./sections";
import { requireSession } from "./session";
import { doneParams } from "./usages";

/** What the creation of a Candidature says back: a refusal, beside its field or in a toast. */
export type CandidatureFormState = {
  count: number;
  error?: string;
  errors?: Record<string, string>;
};

const refusals: Record<CreateRefusal, string> = {
  "annonce-unknown": "Cette Annonce n'existe plus.",
  "annonce-dead":
    "Cette Annonce est non retenue ou expirée : elle n'aura pas de Candidature.",
  "annonce-answered": "Cette Annonce a déjà sa Candidature.",
  "cv-unknown": "Ce CV n'existe plus.",
  "cv-draft":
    "Une Candidature envoyée part avec un CV figé : figez ce brouillon, ou choisissez-en un autre.",
};

const formSchema = z.object({
  cv: z
    .string()
    .regex(/^\d*$/)
    .transform((value) => (value === "" ? undefined : Number(value))),
  status: z.enum(firstStatuses, "Choisissez un statut."),
  sentAt: z.string(),
});

/**
 * Creates the Candidature of an Annonce (ticket 05), « à envoyer » or « envoyée » on
 * the date given (today by default). Sent with a draft, the CV is frozen first
 * (« Figer et marquer envoyée »): what was sent is what the link shows.
 */
export async function createCandidatureAction(
  annonceId: number,
  previous: CandidatureFormState,
  formData: FormData,
): Promise<CandidatureFormState> {
  await requireSession();
  const count = previous.count + 1;
  const parsed = formSchema.safeParse({
    cv: formData.get("cv") ?? "",
    status: formData.get("status"),
    sentAt: formData.get("sentAt") ?? "",
  });
  if (!parsed.success) {
    return { count, error: "Le formulaire est incomplet." };
  }
  const { cv: cvId, status, sentAt } = parsed.data;
  if (status === "envoyee" && !z.iso.date().safeParse(sentAt).success) {
    return {
      count,
      errors: { sentAt: "Une date au format jj/mm/aaaa." },
    };
  }

  const cv = cvId === undefined ? undefined : cvStore().get(cvId);
  if (cvId !== undefined && !cv)
    return { count, error: refusals["cv-unknown"] };
  if (status === "envoyee" && cv?.status === "draft") {
    let frozen: boolean;
    try {
      frozen = await freezeCv(
        cvStore(),
        cv.id,
        corpusStore().readComplete(),
        cvsDir(),
      );
    } catch (error) {
      console.error(error);
      return {
        count,
        error:
          "Les fichiers du CV n'ont pas pu être enregistrés : rien n'a changé.",
      };
    }
    if (!frozen) {
      return {
        count,
        error:
          "Ce CV ne se fige pas encore : il n'est pas rédigé. Marquez la Candidature à envoyer.",
      };
    }
  }

  const store = candidatureStore();
  const created = store.createForAnnonce({
    annonceId,
    ...(cvId === undefined ? {} : { cvId }),
    status,
    ...(status === "envoyee" ? { sentAt } : {}),
  });
  if (!created.ok) return { count, error: refusals[created.refusal] };
  const row = store.get(created.id);
  refresh();
  redirect(
    `${candidaturesPath}/${created.id}?${doneParams.created}=${encodeURIComponent(row ? candidatureLabel(row) : "Candidature")}`,
  );
}
