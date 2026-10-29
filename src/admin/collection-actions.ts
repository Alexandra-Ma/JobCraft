"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { corpusCacheTag } from "@/corpus/cached";
import { referencesTo } from "@/corpus/references";
import { corpusStore } from "@/corpus/store";
import { type FormState, fieldErrors, formToObject } from "./form";
import { requireSession } from "./session";

/** Les collections éditables dans le Backoffice, la page de leur liste et la mise en forme de leur saisie. */
const editable = {
  experiences: {
    listPath: "/admin/experiences",
    // Sans case cochée ni ligne, le formulaire n'envoie pas la liste : elle est vide.
    defaults: { skills: [], missions: [] },
    prepare: (values: Record<string, unknown>) => values,
  },
  skills: {
    listPath: "/admin/competences",
    defaults: {},
    prepare: (values: Record<string, unknown>) => values,
  },
  projects: {
    listPath: "/admin/projets",
    defaults: { skills: [], challenges: [], screenshots: [], links: [] },
    // Cases à cocher : présentes seulement si cochées.
    prepare: ({ draft, featured, ...values }: Record<string, unknown>) => ({
      ...values,
      ...(draft ? { draft: true } : {}),
      ...(featured ? { featured: true } : {}),
    }),
  },
  education: {
    listPath: "/admin/formation",
    defaults: {},
    // L'année est un nombre dans le Corpus, un texte dans le formulaire.
    prepare: ({ year, ...values }: Record<string, unknown>) => ({
      ...values,
      year:
        typeof year === "string" && /^\d+$/.test(year) ? Number(year) : year,
    }),
  },
};

export type EditableCollection = keyof typeof editable;

function settingsOf(collection: EditableCollection) {
  if (!Object.hasOwn(editable, collection)) {
    throw new Error(`Collection non éditable : ${collection}`);
  }
  return editable[collection];
}

/**
 * Crée (`id` nul) ou modifie un élément. L'identifiant d'un élément existant est figé :
 * il sert dans les URL publiques. Après une création, retour à la liste.
 */
export async function saveEntry(
  collection: EditableCollection,
  id: string | null,
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireSession();
  const { listPath, defaults, prepare } = settingsOf(collection);
  const submission = previous.submission + 1;
  const values = prepare({ ...defaults, ...formToObject(formData) });
  const entries: unknown[] = corpusStore().readComplete()[collection];
  const index =
    id === null
      ? entries.length
      : entries.findIndex((entry) => (entry as { id: string }).id === id);
  if (index < 0) {
    return { submission, values, errors: { "": "Cet élément n'existe plus." } };
  }
  const next =
    id === null ? [...entries, values] : entries.with(index, { ...values, id });
  try {
    corpusStore().saveCollection(collection, next);
  } catch (error) {
    if (!(error instanceof z.ZodError)) throw error;
    return {
      submission,
      values,
      errors: fieldErrors(error, [collection, index]),
    };
  }
  updateTag(corpusCacheTag);
  if (id === null) redirect(listPath);
  return {
    submission,
    values: corpusStore().readComplete()[collection][index],
    saved: true,
  };
}

export type DeleteState = {
  error?: string;
  references?: { label: string; href: string }[];
};

/** Supprime un élément, sauf s'il est encore cité ailleurs : on dit alors où. */
export async function deleteEntry(
  collection: EditableCollection,
  id: string,
): Promise<DeleteState> {
  await requireSession();
  const { listPath } = settingsOf(collection);
  const corpus = corpusStore().readComplete();
  const references = referencesTo(corpus, collection, id);
  if (references.length > 0) {
    return {
      error: "Suppression impossible : cet élément est encore cité par :",
      references: references.map((reference) => ({
        label: reference.label,
        href: `${settingsOf(reference.collection).listPath}/${reference.id}`,
      })),
    };
  }
  corpusStore().saveCollection(
    collection,
    corpus[collection].filter((entry) => entry.id !== id),
  );
  updateTag(corpusCacheTag);
  redirect(listPath);
}

/**
 * Monte (`-1`) ou descend (`1`) un élément, dans l'ordre affiché sur le site : les Projets
 * dans toute leur liste, les Compétences parmi celles de leur catégorie. Les Expériences et
 * les Formations, elles, sont triées par date sur le site : leur position ne change rien.
 */
export async function moveEntry(
  collection: "skills" | "projects",
  id: string,
  offset: -1 | 1,
) {
  await requireSession();
  const entries: { id: string; category?: string }[] = [
    ...corpusStore().readComplete()[collection],
  ];
  const from = entries.findIndex((entry) => entry.id === id);
  const moved = entries[from];
  if (!moved) return;
  let to = from + offset;
  while (entries[to] && entries[to]?.category !== moved.category) to += offset;
  if (!entries[to]) return;
  entries.splice(from, 1);
  entries.splice(to, 0, moved);
  corpusStore().saveCollection(collection, entries);
  updateTag(corpusCacheTag);
  refresh();
}
