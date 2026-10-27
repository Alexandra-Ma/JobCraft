import { z } from "zod";
import type { PublicCorpus } from "@/corpus/schema";
import { type Lang, localize } from "../lang";

export const profileSchema = z
  .object({
    name: z.string(),
    title: z.string(),
    location: z.string(),
    photo: z.object({ url: z.string(), alt: z.string() }),
    summary: z.string(),
    tagline: z.string(),
  })
  .meta({ id: "Profile", description: "Identité et accroche." });

export type Profile = z.infer<typeof profileSchema>;

export function getProfile(
  corpus: PublicCorpus,
  query: { lang: Lang },
): Profile {
  return toProfile(corpus, query.lang);
}

function toProfile(corpus: PublicCorpus, lang: Lang): Profile {
  const { profile } = corpus;
  return {
    name: profile.name,
    title: localize(profile.title, lang),
    location: profile.location,
    photo: { url: profile.photo.src, alt: localize(profile.photo.alt, lang) },
    summary: localize(profile.summary, lang),
    tagline: localize(profile.tagline, lang),
  };
}
