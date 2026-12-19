import type { CoverTextKind, CoverTextRow } from "@/corpus/cover-text-store";
import { wordCount } from "@/generator/passages";

/** A text of a Candidature, as its page needs it. */
export type TextState = Pick<
  CoverTextRow,
  "text" | "generation" | "error" | "version" | "edited" | "report"
>;

export type TextStates = Record<CoverTextKind, TextState | undefined>;

/** How each text is named on the page, and the length it aims at (`docs/regles-lettre.md`). */
export const coverTextLabels: Record<
  CoverTextKind,
  {
    /** In the selector and as the label of its field. */
    name: string;
    tab: string;
    write: string;
    rewrite: string;
    the: string;
    ofThe: string;
    none: string;
    running: string;
    /** « 312 mots (visé : 250 à 350) ». */
    size: (text: string) => string;
    rows: number;
  }
> = {
  letter: {
    name: "Lettre de motivation",
    tab: "Lettre",
    write: "Rédiger la lettre",
    rewrite: "Régénérer la lettre",
    the: "la lettre",
    ofThe: "de la lettre",
    none: "Pas encore de lettre.",
    running: "Rédaction de la lettre en cours…",
    size: (text) => {
      const words = wordCount(text);
      return `${words.toLocaleString("fr-FR")} mot${words > 1 ? "s" : ""} (visé : 250 à 350)`;
    },
    rows: 18,
  },
  message: {
    name: "Message d'accompagnement",
    tab: "Message",
    write: "Rédiger le message",
    rewrite: "Régénérer le message",
    the: "le message",
    ofThe: "du message",
    none: "Pas encore de message.",
    running: "Rédaction du message en cours…",
    size: (text) =>
      `${text.length.toLocaleString("fr-FR")} caractère${text.length > 1 ? "s" : ""} (visé : 600 à 1\u00a0000)`,
    rows: 12,
  },
};
