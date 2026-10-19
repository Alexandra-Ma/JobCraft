import { z } from "zod";
import type { Corpus } from "@/corpus/schema";
import { type Lang, localize } from "../lang";
import { collectionSchema, langParam } from "../query";

export const educationSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    school: z.object({
      name: z.string(),
      location: z.string(),
      logo: z.string().optional(),
    }),
    year: z.number().int(),
  })
  .meta({ id: "Education", description: "Un diplôme." });

export type Education = z.infer<typeof educationSchema>;

export const educationListSchema = collectionSchema(
  "EducationList",
  educationSchema,
  { lang: langParam },
);

export type EducationList = z.infer<typeof educationListSchema>;

/** Les diplômes, du plus récent au plus ancien. */
export function listEducation(
  corpus: Corpus,
  query: { lang: Lang },
): EducationList {
  const data = corpus.education
    .toSorted((a, b) => b.year - a.year)
    .map((entry) => ({
      id: entry.id,
      title: localize(entry.title, query.lang),
      school: entry.school,
      year: entry.year,
    }));
  return { meta: { ...query, count: data.length }, data };
}
