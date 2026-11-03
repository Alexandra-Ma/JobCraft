"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { corpusCacheTag } from "@/corpus/cached";
import type { Corpus } from "@/corpus/schema";
import { corpusStore } from "@/corpus/store";
import { type FormState, fieldErrors, formToObject, slugify } from "./form";
import { requireSession } from "./session";
import { usedByOf } from "./skill-choices";
import {
  doneParams,
  elementLabel,
  listPaths,
  type Usage,
  usagesOf,
} from "./usages";

/** Les collections éditables dans le Backoffice et la mise en forme de leur saisie. */
const editable = {
  skillCategories: {
    defaults: {},
    prepare: (values: Record<string, unknown>) => values,
  },
  experiences: {
    // Sans case cochée ni ligne, le formulaire n'envoie pas la liste : elle est vide.
    defaults: { skills: [], missions: [] },
    prepare: (values: Record<string, unknown>) => values,
  },
  skills: {
    defaults: {},
    prepare: (values: Record<string, unknown>) => values,
  },
  projects: {
    defaults: { skills: [], challenges: [], screenshots: [], links: [] },
    // Cases à cocher : présentes seulement si cochées.
    prepare: ({ draft, featured, ...values }: Record<string, unknown>) => ({
      ...values,
      ...(draft ? { draft: true } : {}),
      ...(featured ? { featured: true } : {}),
    }),
  },
  education: {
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

const newSkillsSchema = z
  // The category must exist: the validation of the Corpus checks it.
  .array(z.object({ label: z.string(), category: z.string() }))
  .default([]);

/**
 * The Skills created on the fly in an Experience or Project form (`newSkills.N.…`):
 * their identifier comes from their name, and each goes after the last Skill of its
 * category, in the order of the site. Refused if a name gives no identifier or one
 * that is already taken.
 */
function withNewSkills(
  skills: Corpus["skills"],
  input: unknown,
): { skills: Corpus["skills"]; ids: string[] } | { error: string } {
  const parsed = newSkillsSchema.safeParse(input);
  if (!parsed.success) return { error: "Compétence à créer invalide." };
  const next = [...skills];
  const ids: string[] = [];
  for (const { label, category } of parsed.data) {
    const id = slugify(label);
    if (id === "") return { error: `« ${label} » ne donne pas d'identifiant.` };
    if (next.some((skill) => skill.id === id)) {
      return { error: `La Compétence « ${label} » existe déjà (${id}).` };
    }
    const last = next.findLastIndex((skill) => skill.category === category);
    next.splice(last + 1 || next.length, 0, {
      id,
      label: { fr: label },
      category,
      visibility: "public",
    });
    ids.push(id);
  }
  return { skills: next, ids };
}

const usedBySchema = z.object({
  experiences: z.record(z.string(), z.literal("1")).default({}),
  projects: z.record(z.string(), z.literal("1")).default({}),
});

/**
 * The Experiences and Projects a Skill's form links it to (`usedBy.experiences.<id>`,
 * 2026-11-02): the Skill goes at the end of the Skills of each one newly linked, and
 * leaves each one unlinked, the order of the others kept. Refused if an element is gone.
 */
function withUsedBy(
  corpus: Corpus,
  skillId: string,
  input: unknown,
): Pick<Corpus, "experiences" | "projects"> | { error: string } {
  const parsed = usedBySchema.safeParse(input ?? {});
  if (!parsed.success) return { error: "Rattachements invalides." };
  const relink = <Entry extends { id: string; skills: string[] }>(
    entries: Entry[],
    wanted: Record<string, "1">,
  ): Entry[] =>
    entries.map((entry) => {
      const want = Object.hasOwn(wanted, entry.id);
      const has = entry.skills.includes(skillId);
      if (want === has) return entry;
      return {
        ...entry,
        skills: want
          ? [...entry.skills, skillId]
          : entry.skills.filter((skill) => skill !== skillId),
      };
    });
  const gone = [
    ...Object.keys(parsed.data.experiences).filter(
      (id) => !corpus.experiences.some((entry) => entry.id === id),
    ),
    ...Object.keys(parsed.data.projects).filter(
      (id) => !corpus.projects.some((entry) => entry.id === id),
    ),
  ];
  if (gone.length > 0) {
    return {
      error: `« ${gone.join(", ")} » n'existe plus : rechargez la page.`,
    };
  }
  return {
    experiences: relink(corpus.experiences, parsed.data.experiences),
    projects: relink(corpus.projects, parsed.data.projects),
  };
}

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
  const { defaults, prepare } = settingsOf(collection);
  const submission = previous.submission + 1;
  const prepared: Record<string, unknown> = prepare({
    ...defaults,
    ...formToObject(formData),
  });
  const { newSkills, usedBy, ...values } = prepared;
  const corpus = corpusStore().readComplete();
  const entries: unknown[] = corpus[collection];
  const index =
    id === null
      ? entries.length
      : entries.findIndex((entry) => (entry as { id: string }).id === id);
  if (index < 0) {
    return { submission, values, errors: { "": "Cet élément n'existe plus." } };
  }
  // Skills created on the fly are written with the element, or not at all.
  const created =
    collection === "experiences" || collection === "projects"
      ? withNewSkills(corpus.skills, newSkills)
      : { skills: corpus.skills, ids: [] };
  // On refusal, the form gets back what was typed, Skills to create and links included.
  const submitted = { ...values, newSkills, usedBy };
  if ("error" in created) {
    return { submission, values: submitted, errors: { skills: created.error } };
  }
  // A Skill's links to Experiences and Projects, written with it (its form only sends
  // them; without an identifier, the Skill itself is refused below).
  const skillId = id ?? (typeof values.id === "string" ? values.id : "");
  const relinked =
    collection === "skills" && usedBy !== undefined && skillId !== ""
      ? withUsedBy(corpus, skillId, usedBy)
      : null;
  if (relinked && "error" in relinked) {
    return {
      submission,
      values: submitted,
      errors: { usedBy: relinked.error },
    };
  }
  const linked = {
    ...values,
    ...(created.ids.length > 0
      ? {
          skills: [
            ...(Array.isArray(values.skills) ? values.skills : []),
            ...created.ids,
          ],
        }
      : {}),
  };
  const next =
    id === null ? [...entries, linked] : entries.with(index, { ...linked, id });
  try {
    corpusStore().saveCollections({
      ...(relinked ?? {}),
      ...(created.ids.length > 0 ? { skills: created.skills } : {}),
      [collection]: next,
    });
  } catch (error) {
    if (!(error instanceof z.ZodError)) throw error;
    return {
      submission,
      values: submitted,
      errors: fieldErrors(error, [collection, index]),
    };
  }
  updateTag(corpusCacheTag);
  if (id === null) {
    // Back to the list, which tells the creation.
    const saved = corpusStore().readComplete();
    const created = saved[collection][index]?.id ?? "";
    const label = elementLabel(saved, collection, created);
    redirect(
      `${listPaths[collection]}?${doneParams.created}=${encodeURIComponent(label)}`,
    );
  }
  const saved = corpusStore().readComplete();
  return {
    submission,
    values:
      collection === "skills"
        ? { ...saved.skills[index], usedBy: usedByOf(saved, skillId) }
        : saved[collection][index],
    saved: true,
  };
}

export type DeleteState = {
  /** Set when the element is still used: it was not deleted. */
  usages?: Usage[];
  /** The deletion failed for another reason. */
  error?: string;
};

/**
 * Supprime un élément, sauf s'il est encore utilisé ailleurs : on dit alors par quoi.
 * Supprimé, retour à la liste, qui l'annonce (`?supprime=` : la page de l'élément,
 * rafraîchie par l'invalidation du cache, n'existe plus pour le faire).
 */
export async function deleteEntry(
  collection: EditableCollection,
  id: string,
): Promise<DeleteState> {
  await requireSession();
  const corpus = corpusStore().readComplete();
  // The page already showed the usages; checked again, they may have changed since.
  const usages = usagesOf(corpus, collection, id);
  if (usages.length > 0) return { usages };
  const label = elementLabel(corpus, collection, id);
  try {
    corpusStore().saveCollection(
      collection,
      corpus[collection].filter((entry) => entry.id !== id),
    );
  } catch (error) {
    console.error(error);
    return {
      error: `La suppression de «\u00a0${label}\u00a0» a échoué\u00a0: rien n'a changé.`,
    };
  }
  updateTag(corpusCacheTag);
  redirect(
    `${listPaths[collection]}?${doneParams.deleted}=${encodeURIComponent(label)}`,
  );
}

/**
 * Monte (`-1`) ou descend (`1`) un élément, dans l'ordre affiché sur le site : les
 * Catégories de Compétences et les Projets dans toute leur liste, les Compétences parmi celles de leur catégorie. Les Expériences et
 * les Formations, elles, sont triées par date sur le site : leur position ne change rien.
 */
export async function moveEntry(
  collection: "skillCategories" | "skills" | "projects",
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
