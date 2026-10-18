import { z } from "zod";

/** Texte rédigé en français, avec une traduction anglaise facultative. */
export const localizedSchema = z.object({
  fr: z.string().min(1),
  en: z.string().min(1).optional(),
});

export const profileEntrySchema = z.object({
  name: z.string().min(1),
  title: localizedSchema,
  location: z.string().min(1),
  photo: z.object({
    src: z.string().startsWith("/"),
    alt: localizedSchema,
  }),
  summary: localizedSchema,
});

export const skillCategories = [
  "frontend",
  "backend",
  "tooling",
  "language",
  "business",
] as const;

export const skillEntrySchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "identifiant en kebab-case"),
  label: localizedSchema,
  category: z.enum(skillCategories),
  /** Niveau, pour les langues (CECRL). */
  level: z.string().optional(),
});

/** Les éléments d'une collection ont des identifiants uniques. */
function uniqueIds<T extends { id: string }>(items: T[], ctx: z.RefinementCtx) {
  const seen = new Set<string>();
  items.forEach((item, index) => {
    if (seen.has(item.id)) {
      ctx.addIssue({
        code: "custom",
        message: `identifiant en double : ${item.id}`,
        path: [index, "id"],
      });
    }
    seen.add(item.id);
  });
}

export const corpusSchema = z.object({
  profile: profileEntrySchema,
  skills: z.array(skillEntrySchema).superRefine(uniqueIds),
});

export type Localized = z.infer<typeof localizedSchema>;
export type SkillCategory = (typeof skillCategories)[number];
export type Corpus = z.infer<typeof corpusSchema>;
export type CorpusInput = z.input<typeof corpusSchema>;
