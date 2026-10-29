import { z } from "zod";
import type { PublicCorpus } from "@/corpus/schema";
import type { Outcome } from "../http";
import { type Lang, localize } from "../lang";
import { notFound } from "../problem";
import { collectionSchema, langParam } from "../query";

export const skillSchema = z
  .object({
    id: z.string(),
    label: z.string(),
    category: z.string().meta({
      description:
        "Identifiant de sa Catégorie de Compétences (voir /skill-categories).",
    }),
    level: z.string().optional(),
  })
  .meta({ id: "Skill", description: "Une Compétence." });

export type Skill = z.infer<typeof skillSchema>;

export const skillDetailSchema = skillSchema
  .extend({
    experiences: z
      .array(
        z.object({ id: z.string(), title: z.string(), employer: z.string() }),
      )
      .meta({
        description: "Les Expériences où la Compétence a été mise en œuvre.",
      }),
    projects: z
      .array(z.object({ id: z.string(), title: z.string() }))
      .meta({ description: "Les Projets qui la mobilisent." }),
  })
  .meta({
    id: "SkillDetail",
    description:
      "Une Compétence, et les Expériences et Projets qui la prouvent.",
  });

export type SkillDetail = z.infer<typeof skillDetailSchema>;

/** One of these values; none at all accepts nothing. */
function oneOf(values: string[]) {
  const [first, ...rest] = values;
  return first === undefined ? z.never() : z.enum([first, ...rest]);
}

/** A category shown by the API: the list is taken from the Corpus, which can change. */
export function skillCategoryParam(corpus: PublicCorpus) {
  return oneOf(corpus.skillCategories.map((category) => category.id))
    .optional()
    .meta({ description: "Ne garder que les Compétences de cette catégorie." });
}

/** Identifiant d'une Compétence existante : la liste est tirée du Corpus, qui peut changer à tout moment. */
export function skillIdParam(corpus: PublicCorpus) {
  return z.enum(
    corpus.skills.map((skill) => skill.id) as [string, ...string[]],
  );
}

export const skillsQuery = (corpus: PublicCorpus) =>
  z.object({ lang: langParam, category: skillCategoryParam(corpus) });

export const skillIdParams = z.object({
  id: z
    .string()
    .meta({ description: "Identifiant de la Compétence.", example: "react" }),
});

export const skillListSchema = (corpus: PublicCorpus) =>
  collectionSchema("SkillList", skillSchema, {
    lang: langParam,
    category: skillCategoryParam(corpus),
  });

export type SkillList = z.infer<ReturnType<typeof skillListSchema>>;

function toSkill(entry: PublicCorpus["skills"][number], lang: Lang): Skill {
  return {
    id: entry.id,
    label: localize(entry.label, lang),
    category: entry.category,
    ...(entry.level ? { level: entry.level } : {}),
  };
}

/** Compétences rangées par catégorie, dans l'ordre des catégories puis du Corpus. */
export function listSkills(
  corpus: PublicCorpus,
  query: { lang: Lang; category?: string },
): SkillList {
  const data = corpus.skillCategories
    .filter(({ id }) => !query.category || id === query.category)
    .flatMap(({ id }) =>
      corpus.skills
        .filter((entry) => entry.category === id)
        .map((entry) => toSkill(entry, query.lang)),
    );
  return {
    meta: { ...query, count: data.length },
    data,
  };
}

export function getSkill(
  corpus: PublicCorpus,
  id: string,
  query: { lang: Lang },
): Outcome {
  const entry = corpus.skills.find((skill) => skill.id === id);
  if (!entry) {
    return notFound(
      `/api/v1/skills/${id}`,
      `Aucune Compétence ne porte l'identifiant ${id}.`,
      { available: corpus.skills.map((skill) => skill.id) },
    );
  }
  const body: SkillDetail = {
    ...toSkill(entry, query.lang),
    experiences: corpus.experiences
      .filter((experience) => experience.skills.includes(id))
      .toSorted((a, b) => b.period.start.localeCompare(a.period.start))
      .map((experience) => ({
        id: experience.id,
        title: localize(experience.title, query.lang),
        employer: experience.employer.name,
      })),
    projects: corpus.projects
      .filter((project) => project.skills.includes(id))
      .map((project) => ({
        id: project.id,
        title: localize(project.title, query.lang),
      })),
  };
  return { body };
}
