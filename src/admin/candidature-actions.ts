"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  type CreateRefusal,
  candidatureLabel,
  candidatureStore,
  directTypes,
  type FirstStatus,
  firstStatuses,
} from "@/corpus/candidature-store";
import { cvsDir } from "@/corpus/cv-files";
import { cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import { freezeCv } from "@/generator/freeze";
import { candidatureStartFor } from "./candidature-start";
import type { CvStepState } from "./cv-actions";
import { candidaturesPath } from "./sections";
import { requireSession } from "./session";
import { doneParams } from "./usages";

/** What the creation of a Candidature says back: a refusal, beside its field or in a toast. */
export type CandidatureFormState = {
  count: number;
  /** Created, the page kept: what the toast tells. */
  done?: string;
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
 * Checks the date and the CV of a Candidature about to be created; sent with a
 * draft, the CV is frozen first (« Figer et marquer envoyée »). What refuses it, if
 * anything does.
 */
async function checkedCv(
  cvId: number | undefined,
  status: FirstStatus,
  sentAt: string,
): Promise<Omit<CandidatureFormState, "count"> | undefined> {
  if (status === "envoyee" && !z.iso.date().safeParse(sentAt).success) {
    return { errors: { sentAt: "Une date au format jj/mm/aaaa." } };
  }
  const cv = cvId === undefined ? undefined : cvStore().get(cvId);
  if (cvId !== undefined && !cv) return { error: refusals["cv-unknown"] };
  if (status !== "envoyee" || cv?.status !== "draft") return undefined;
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
      error:
        "Les fichiers du CV n'ont pas pu être enregistrés\u00a0: rien n'a changé.",
    };
  }
  return frozen
    ? undefined
    : {
        error:
          "Ce CV ne se fige pas encore\u00a0: il n'est pas rédigé. Marquez la Candidature à envoyer.",
      };
}

/** Opens the Candidature just created, whose page tells it. */
function openCreated(id: number): never {
  const row = candidatureStore().get(id);
  refresh();
  redirect(
    `${candidaturesPath}/${id}?${doneParams.created}=${encodeURIComponent(row ? candidatureLabel(row) : "Candidature")}`,
  );
}

/**
 * Creates the Candidature of an Annonce (ticket 05), « à envoyer » or « envoyée » on
 * the date given (today by default). Sent with a draft, the CV is frozen first
 * (« Figer et marquer envoyée »): what was sent is what the link shows. Opens the
 * Candidature, unless the button pressed keeps the page (`next` is `stay`).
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
  const refused = await checkedCv(cvId, status, sentAt);
  if (refused) return { count, ...refused };

  const store = candidatureStore();
  const created = store.createForAnnonce({
    annonceId,
    ...(cvId === undefined ? {} : { cvId }),
    status,
    ...(status === "envoyee" ? { sentAt } : {}),
  });
  if (!created.ok) return { count, error: refusals[created.refusal] };
  // « Retenir »: the Annonce stays open, to go on sorting; « Retenir et ouvrir » opens
  // the Candidature.
  if (formData.get("next") !== "stay") openCreated(created.id);
  const row = store.get(created.id);
  refresh();
  return {
    count,
    done: `Candidature créée\u00a0: «\u00a0${row ? candidatureLabel(row) : "Candidature"}\u00a0».`,
  };
}

const directSchema = z.object({
  type: z.enum(directTypes),
  recipient: z
    .string()
    .trim()
    .min(
      1,
      "Le destinataire est obligatoire\u00a0: une entreprise, un organisme.",
    ),
  title: z.string().trim(),
});

/**
 * Creates a Candidature spontanée or a Transmission (ticket 06): its recipient
 * (required), its job (optional), its CV (or none), « à envoyer » or « envoyée ».
 * Same rule for the CV as an answer to an Annonce.
 */
export async function createDirectCandidatureAction(
  previous: CandidatureFormState,
  formData: FormData,
): Promise<CandidatureFormState> {
  await requireSession();
  const count = previous.count + 1;
  const direct = directSchema.safeParse({
    type: formData.get("type"),
    recipient: formData.get("recipient") ?? "",
    title: formData.get("title") ?? "",
  });
  if (!direct.success) {
    const recipient = direct.error.issues.find(
      (issue) => issue.path[0] === "recipient",
    );
    return recipient
      ? { count, errors: { recipient: recipient.message } }
      : { count, error: "Le formulaire est incomplet." };
  }
  const parsed = formSchema.safeParse({
    cv: formData.get("cv") ?? "",
    status: formData.get("status"),
    sentAt: formData.get("sentAt") ?? "",
  });
  if (!parsed.success) {
    return { count, error: "Le formulaire est incomplet." };
  }
  const { cv: cvId, status, sentAt } = parsed.data;
  const refused = await checkedCv(cvId, status, sentAt);
  if (refused) return { count, ...refused };

  const created = candidatureStore().createDirect({
    type: direct.data.type,
    recipient: direct.data.recipient,
    ...(direct.data.title ? { title: direct.data.title } : {}),
    ...(cvId === undefined ? {} : { cvId }),
    status,
    ...(status === "envoyee" ? { sentAt } : {}),
  });
  if (!created.ok) return { count, error: refusals[created.refusal] };
  openCreated(created.id);
}

/**
 * « Figer et créer la Candidature » from the review of a draft (ticket 06): the CV is
 * frozen, then the creation of its Candidature opens, already « envoyée ».
 */
export async function freezeAndApplyAction(cvId: number): Promise<CvStepState> {
  await requireSession();
  let frozen: boolean;
  try {
    frozen = await freezeCv(
      cvStore(),
      cvId,
      corpusStore().readComplete(),
      cvsDir(),
    );
  } catch (error) {
    console.error(error);
    return {
      error:
        "Les fichiers du CV n'ont pas pu être enregistrés\u00a0: il n'est pas figé.",
    };
  }
  const cv = cvStore().get(cvId);
  if (!frozen || !cv) {
    return {
      error: "Ce CV ne se fige pas\u00a0: il l'est déjà, ou n'est pas rédigé.",
    };
  }
  refresh();
  const start = candidatureStartFor(cv);
  redirect(
    "href" in start
      ? `${start.href}${start.href.includes("?") ? "&" : "?"}envoyee`
      : `${candidaturesPath}/${start.existing.id}`,
  );
}
