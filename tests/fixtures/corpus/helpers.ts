import type { CorpusImage, Localized } from "../../../src/corpus/schema.ts";

/** Texte rédigé en français seulement. */
export const fr = (text: string): Localized => ({ fr: text });

/** Une image fournie sous /public/images, avec son texte alternatif. */
export const image = (path: string, alt: Localized): CorpusImage => ({
  src: `/images/${path}`,
  alt,
});

/** En attendant la vraie image : une illustration neutre, et ce qu'elle montrera. */
export const placeholderImage = (alt: string): CorpusImage => ({
  src: "/images/projects/placeholder.svg",
  alt: fr(alt),
});
