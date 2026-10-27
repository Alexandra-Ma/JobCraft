import { z } from "zod";
import type { PublicCorpus } from "@/corpus/schema";
import { type Lang, localize } from "../lang";
import { collectionSchema, langParam } from "../query";

export const educationSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    school: z.object({
      name: z.string(),
      location: z.string(),
      logo: z
        .object({ url: z.string(), alt: z.string() })
        .optional()
        .meta({ description: "Logo de l'école, quand il est fourni." }),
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
  corpus: PublicCorpus,
  query: { lang: Lang },
): EducationList {
  const data = corpus.education
    .toSorted((a, b) => b.year - a.year)
    .map((entry) => ({
      id: entry.id,
      title: localize(entry.title, query.lang),
      school: {
        name: entry.school.name,
        location: entry.school.location,
        ...(entry.school.logo
          ? {
              logo: {
                url: entry.school.logo.src,
                alt: localize(entry.school.logo.alt, query.lang),
              },
            }
          : {}),
      },
      year: entry.year,
    }));
  return { meta: { ...query, count: data.length }, data };
}
