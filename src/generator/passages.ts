/**
 * The Passages à compléter of a letter or a message (ADR 0017): what the writing could
 * not say without inventing, left for Alexandra as `[À compléter : …]`. Plain text
 * work, shared by the generator and the Backoffice's screens.
 */
export const marker = /\[À compléter[^\]]*\]/g;

/** A Passage à compléter, as written in the text. */
export const passageOf = (missing: string) => `[À compléter : ${missing}]`;

/** The Passages à compléter left in a text, as written. */
export function passages(text: string): string[] {
  return text.match(marker) ?? [];
}

/** What a Passage says is missing: « pourquoi cette entreprise ». */
export const missingOf = (passage: string) =>
  passage
    .replace(/^\[À compléter\s*:?\s*/, "")
    .replace(/\]$/, "")
    .trim();

/** A text cut at its Passages, to show them apart. */
export function splitAtPassages(
  text: string,
): { text: string; passage: boolean }[] {
  return text
    .split(/(\[À compléter[^\]]*\])/)
    .map((part, index) => ({ text: part, passage: index % 2 === 1 }))
    .filter((part) => part.text !== "");
}
