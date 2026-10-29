import { z } from "zod";
import { type PublicCorpus, skillCategoryNatures } from "@/corpus/schema";
import { type Lang, localize } from "../lang";
import { collectionSchema, langParam } from "../query";

export const skillCategorySchema = z
  .object({
    id: z.string(),
    label: z.string(),
    symbol: z.string().optional().meta({
      description: "Un signe court qui la représente (`</>`).",
    }),
    nature: z.enum(skillCategoryNatures).meta({
      description:
        "Ce que sont ses Compétences : du savoir-faire, du métier ou des langues (avec un niveau CECRL).",
    }),
    aliases: z.array(z.string()).meta({
      description: "D'autres noms qui la désignent (« front »).",
    }),
  })
  .meta({
    id: "SkillCategory",
    description: "Une Catégorie de Compétences.",
  });

export type SkillCategory = z.infer<typeof skillCategorySchema>;

export const skillCategoriesQuery = z.object({ lang: langParam });

export const skillCategoryListSchema = collectionSchema(
  "SkillCategoryList",
  skillCategorySchema,
  { lang: langParam },
);

export type SkillCategoryList = z.infer<typeof skillCategoryListSchema>;

export function toSkillCategory(
  category: PublicCorpus["skillCategories"][number],
  lang: Lang,
): SkillCategory {
  return {
    id: category.id,
    label: localize(category.label, lang),
    ...(category.symbol ? { symbol: category.symbol } : {}),
    nature: category.nature,
    aliases: category.aliases ?? [],
  };
}

/** The categories that have at least one public Skill, in the order of the site. */
export function listSkillCategories(
  corpus: PublicCorpus,
  query: { lang: Lang },
): SkillCategoryList {
  const data = corpus.skillCategories.map((category) =>
    toSkillCategory(category, query.lang),
  );
  return { meta: { ...query, count: data.length }, data };
}
