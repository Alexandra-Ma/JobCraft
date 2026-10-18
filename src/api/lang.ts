import type { Localized } from "@/corpus/schema";

export const langs = ["fr", "en"] as const;
export type Lang = (typeof langs)[number];
export const defaultLang: Lang = "fr";

/** Tant qu'une traduction manque, on retombe sur le français. */
export function localize(text: Localized, lang: Lang): string {
  return text[lang] ?? text.fr;
}
