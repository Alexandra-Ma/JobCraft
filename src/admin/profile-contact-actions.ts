"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { corpusCacheTag } from "@/corpus/cached";
import { corpusStore } from "@/corpus/store";
import { type FormState, formToObject, partErrors } from "./form";
import { requireSession } from "./session";

const asObject = (value: unknown) =>
  value && typeof value === "object" ? value : {};

/**
 * Enregistre le Profil et le Contact, saisis dans un même formulaire (champs `profile.…`
 * et `contact.…`) : validation par le schéma du Corpus complet, écriture des deux ou
 * d'aucun, puis invalidation du cache des pages publiques.
 */
export async function saveProfileAndContact(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireSession();
  const submission = previous.submission + 1;
  const { profile, contact } = formToObject(formData);
  const values = {
    profile: asObject(profile),
    // Sans aucun lien, le formulaire n'envoie aucun champ `links` : la liste est vide.
    contact: { links: [], ...asObject(contact) },
  };
  try {
    corpusStore().saveSingles(values);
  } catch (error) {
    if (!(error instanceof z.ZodError)) throw error;
    return {
      submission,
      values,
      errors: partErrors(error, ["profile", "contact"]),
    };
  }
  updateTag(corpusCacheTag);
  const saved = corpusStore().readComplete();
  return {
    submission,
    values: { profile: saved.profile, contact: saved.contact },
    saved: true,
  };
}
