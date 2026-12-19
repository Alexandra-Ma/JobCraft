import { rmSync } from "node:fs";
import { join } from "node:path";
import { annonceStore } from "@/corpus/annonce-store";
import { candidatureStore } from "@/corpus/candidature-store";
import { coverTextStore } from "@/corpus/cover-text-store";
import { cvsDir, writeCvFile } from "@/corpus/cv-files";
import { corpusStore } from "@/corpus/store";
import { letterHead } from "@/generator/letter-layout";
import { passages } from "@/generator/passages";
import { renderLetterPdf } from "@/generator/render-letter-pdf";
import { letterAimOf } from "./cover-material";

/** The name of a letter's kept PDF, in the folder of the CV files. */
const keptName = (candidatureId: number) => `lettre-${candidatureId}.pdf`;

/** The PDF of a Candidature's letter as it reads today; none for a Transmission. */
export async function renderLetterOf(
  candidatureId: number,
  text: string,
): Promise<Buffer | undefined> {
  const candidature = candidatureStore().get(candidatureId);
  if (!candidature) return undefined;
  const annonce =
    candidature.annonceId === undefined
      ? undefined
      : annonceStore().get(candidature.annonceId);
  const aim = letterAimOf(candidature, annonce);
  if (!aim) return undefined;
  return renderLetterPdf(letterHead(corpusStore().readComplete(), aim), text);
}

/**
 * Keeps the letter's PDF in step with its Candidature, after any change of status: once
 * it left « à envoyer », the PDF is rendered one last time and kept as it is (a change
 * of template or of the Profil never changes a letter already sent); back to « à
 * envoyer », the kept file goes and the letter is rendered from its text again. A
 * letter with a Passage à compléter left is never kept: it cannot be downloaded.
 */
export async function syncLetterFile(candidatureId: number): Promise<void> {
  const texts = coverTextStore();
  const letter = texts.get(candidatureId, "letter");
  if (!letter) return;
  const sent = candidatureStore().get(candidatureId)?.status !== "a-envoyer";
  if (!sent) {
    if (letter.file) {
      rmSync(join(cvsDir(), letter.file), { force: true });
      texts.setFile(candidatureId, "letter", undefined);
    }
    return;
  }
  if (letter.file || letter.text === "" || passages(letter.text).length > 0) {
    return;
  }
  const pdf = await renderLetterOf(candidatureId, letter.text);
  if (!pdf) return;
  const name = keptName(candidatureId);
  writeCvFile(cvsDir(), name, pdf);
  texts.setFile(candidatureId, "letter", name);
}

/** Removes the kept PDF of a Candidature about to be deleted. */
export function removeLetterFile(candidatureId: number): void {
  const file = coverTextStore().get(candidatureId, "letter")?.file;
  if (file) rmSync(join(cvsDir(), file), { force: true });
}
