import { z } from "zod";
import type { CoverReport, CoverTextKind } from "@/corpus/cover-text-store";
import type { Corpus } from "@/corpus/schema";
import { factIndex } from "./facts";
import { marker, missingOf, passageOf, passages } from "./passages";

/**
 * Where a paragraph comes from (ADR 0017): the parcours (it cites its Faits), the
 * Annonce, the Précisions, a formula (greeting, closing) or a Passage à compléter.
 */
export const paragraphOrigins = [
  "parcours",
  "annonce",
  "precisions",
  "formule",
  "passage",
] as const;

/** What the Provider proposes: the text in paragraphs, each saying where it comes from. */
export const coverDraftSchema = z.object({
  paragraphs: z.array(
    z.object({
      origin: z.enum(paragraphOrigins),
      text: z
        .string()
        .describe(
          "The paragraph; for a `passage`, only what is missing (« pourquoi cette entreprise »)",
        ),
      facts: z
        .array(z.string())
        .describe("Paths of the Faits it comes from, for a `parcours` only"),
    }),
  ),
});

export type CoverDraft = z.infer<typeof coverDraftSchema>;

/** What the code needs to check a draft: what the writing could draw on. */
export type CoverSources = {
  kind: CoverTextKind;
  /** The Annonce has a text to quote. */
  annonce: boolean;
  precisions: string;
  /** Through an Intermédiaire, the employer is not named: no Passage asks why this company. */
  viaIntermediary?: boolean;
};

/** At most this many Passages in a text; beyond, a single one names all that is missing. */
export const maxPassages = 3;

/**
 * The motivation is never deduced from an Annonce: without Précisions, a Passage.
 * Except through an Intermédiaire, where the employer is unknown: nothing is asked.
 */
const motivation = "votre motivation pour ce poste et cette entreprise";

const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/**
 * The text of a letter or a message from a draft, with only what is backed (ADR 0017):
 * a paragraph on the parcours keeps the Faits that exist and goes if none does; one
 * said to come from the Précisions or the Annonce when there is none becomes a Passage
 * à compléter or goes; without Précisions, the motivation is a Passage. No more than
 * three Passages; the signature is added here (the name; for a message, the phone too).
 */
export function assembleCoverText(
  corpus: Corpus,
  draft: CoverDraft,
  sources: CoverSources,
): { text: string; report: CoverReport } {
  const known = factIndex(corpus);
  const report: CoverReport = { facts: [], removed: [] };
  const name = corpus.profile.name;
  const paragraphs: { text: string; formula: boolean }[] = [];
  for (const paragraph of draft.paragraphs) {
    const text = paragraph.text.trim();
    if (text === "") continue;
    // The signature is the code's: the name the Provider may have added goes.
    if (fold(text) === fold(name)) continue;
    switch (paragraph.origin) {
      case "passage":
        paragraphs.push({ text: passageOf(missingOf(text)), formula: false });
        break;
      case "parcours": {
        const facts = paragraph.facts.filter((path) => known.has(path));
        if (facts.length === 0 && passages(text).length === 0) {
          report.removed.push(text);
          break;
        }
        report.facts.push({ text, facts });
        paragraphs.push({ text, formula: false });
        break;
      }
      case "precisions":
        if (
          sources.viaIntermediary &&
          sources.precisions.trim() === "" &&
          passages(text).length === 0
        ) {
          report.removed.push(text);
          break;
        }
        paragraphs.push({
          text:
            sources.precisions.trim() === "" && passages(text).length === 0
              ? passageOf(motivation)
              : text,
          formula: false,
        });
        break;
      case "annonce":
        if (!sources.annonce && passages(text).length === 0) {
          report.removed.push(text);
          break;
        }
        paragraphs.push({ text, formula: false });
        break;
      case "formule":
        paragraphs.push({ text, formula: true });
        break;
    }
  }
  const hasPassage = paragraphs.some(({ text }) => passages(text).length > 0);
  if (
    sources.precisions.trim() === "" &&
    !hasPassage &&
    !sources.viaIntermediary
  ) {
    // Before the closing formulas, where the motivation is expected.
    let closing = paragraphs.length;
    while (closing > 1 && paragraphs[closing - 1]?.formula) closing -= 1;
    paragraphs.splice(closing, 0, {
      text: passageOf(motivation),
      formula: false,
    });
  }
  const body = withinMaxPassages(paragraphs.map(({ text }) => text));
  // A message carries the phone under the name; a letter has it in its header.
  const phone = sources.kind === "message" ? corpus.contact.phone : undefined;
  const signature = [name, ...(phone ? [phone] : [])].join("\n");
  // In a message, the signature follows « Cordialement, » on the next line.
  const closed =
    sources.kind === "message" && (paragraphs.at(-1)?.formula ?? false);
  return {
    text: `${body.join("\n\n")}${closed ? "\n" : "\n\n"}${signature}`,
    report,
  };
}

/** Beyond three Passages, the first one names all that is missing and the others go. */
function withinMaxPassages(paragraphs: string[]): string[] {
  const all = paragraphs.flatMap(passages);
  if (all.length <= maxPassages) return paragraphs;
  const merged = passageOf([...new Set(all.map(missingOf))].join(" ; "));
  let placed = false;
  return paragraphs
    .map((paragraph) =>
      paragraph
        .replace(marker, () => {
          if (placed) return "";
          placed = true;
          return merged;
        })
        .replace(/[ \t]{2,}/g, " ")
        .trim(),
    )
    .filter((paragraph) => paragraph !== "");
}
