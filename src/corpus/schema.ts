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

export const corpusSchema = z.object({
  profile: profileEntrySchema,
});

export type Localized = z.infer<typeof localizedSchema>;
export type Corpus = z.infer<typeof corpusSchema>;
export type CorpusInput = z.input<typeof corpusSchema>;
