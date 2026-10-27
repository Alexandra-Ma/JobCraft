"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { corpusCacheTag } from "@/corpus/cached";
import { corpusStore } from "@/corpus/store";
import { type FormState, fieldErrors, formToObject } from "./form";
import { requireSession } from "./session";

/**
 * Enregistre le Profil ou le Contact : validation par le schéma du Corpus complet,
 * écriture, puis invalidation du cache des pages publiques.
 */
async function saveSingle(
  key: "profile" | "contact",
  previous: FormState,
  formData: FormData,
  defaults: Record<string, unknown> = {},
): Promise<FormState> {
  const values = { ...defaults, ...formToObject(formData) };
  const submission = previous.submission + 1;
  try {
    corpusStore().saveSingle(key, values);
  } catch (error) {
    if (!(error instanceof z.ZodError)) throw error;
    return { submission, values, errors: fieldErrors(error, [key]) };
  }
  updateTag(corpusCacheTag);
  return { submission, values: corpusStore().readComplete()[key], saved: true };
}

export async function saveProfile(previous: FormState, formData: FormData) {
  await requireSession();
  return saveSingle("profile", previous, formData);
}

export async function saveContact(previous: FormState, formData: FormData) {
  await requireSession();
  // Sans aucun lien, le formulaire n'envoie aucun champ `links` : la liste est vide.
  return saveSingle("contact", previous, formData, { links: [] });
}
