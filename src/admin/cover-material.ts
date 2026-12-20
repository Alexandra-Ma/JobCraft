import type { AnnonceRow } from "@/corpus/annonce-store";
import type { CandidatureRow } from "@/corpus/candidature-store";
import type { CoverTextKind } from "@/corpus/cover-text-store";
import type { CvRow } from "@/corpus/cv-store";
import type { CoverMaterial } from "@/generator/cover-prompt";
import type { LetterAim } from "@/generator/letter-layout";

/** The text of an Annonce a letter can quote: none for one imported without it. */
export const annonceTextOf = (annonce: AnnonceRow | undefined) =>
  annonce?.archived ? annonce.annonce.text : undefined;

/**
 * What the letter or the message of a Candidature is written from, besides the Corpus:
 * its Annonce and its archived text, its CV if it is written, its Précisions, and
 * whether the Annonce goes through an Intermédiaire who does not name the employer. Nothing
 * for a Transmission, which has neither.
 */
export function coverMaterialOf(
  format: CoverTextKind,
  candidature: CandidatureRow,
  annonce: AnnonceRow | undefined,
  cv: CvRow | undefined,
): CoverMaterial | undefined {
  if (candidature.type === "transmission") return undefined;
  const text = annonceTextOf(annonce);
  const detailed =
    cv?.generation === "done" && cv.content
      ? cv.content.sections.flatMap((section) =>
          section.kind === "experience"
            ? section.items
                .filter((item) => item.bullets.length > 0)
                .map((item) => `${item.title} (${item.employer})`)
            : [],
        )
      : undefined;
  return {
    format,
    type: candidature.type,
    ...(candidature.title ? { title: candidature.title } : {}),
    ...(candidature.recipient ? { recipient: candidature.recipient } : {}),
    ...(annonce
      ? {
          annonce: {
            title: annonce.annonce.title,
            // Through an Intermédiaire, the company the Annonce names is the firm.
            ...(annonce.annonce.company
              ? candidature.viaIntermediary
                ? { intermediary: annonce.annonce.company }
                : { company: annonce.annonce.company }
              : {}),
            ...(annonce.annonce.plateforme
              ? { plateforme: annonce.annonce.plateforme }
              : {}),
            ...(text ? { text } : {}),
          },
        }
      : {}),
    ...(cv?.content && detailed
      ? { cv: { title: cv.content.header.title, experiences: detailed } }
      : {}),
    precisions: candidature.precisions,
    ...(annonce && candidature.viaIntermediary
      ? { viaIntermediary: true }
      : {}),
  };
}

/** What the head of a Candidature's letter is laid out from; none for a Transmission. */
export function letterAimOf(
  candidature: CandidatureRow,
  annonce: AnnonceRow | undefined,
): LetterAim | undefined {
  if (candidature.type === "transmission") return undefined;
  const text = annonceTextOf(annonce);
  return {
    type: candidature.type,
    ...(candidature.title ? { title: candidature.title } : {}),
    ...(candidature.recipient ? { recipient: candidature.recipient } : {}),
    ...(text ? { annonceText: text } : {}),
  };
}
