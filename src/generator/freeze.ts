import { type CvFormat, removeCvFiles, writeCvFiles } from "@/corpus/cv-files";
import type { CvStore } from "@/corpus/cv-store";
import type { Corpus } from "@/corpus/schema";
import type { GeneratedCv } from "./cv";
import { profilePhoto } from "./cv-photo";
import { renderDocx } from "./render-docx";
import { renderPdf } from "./render-pdf";

/** A CV as a file, by code, with the Profile's photo when the CV asks for it. */
export async function renderCv(
  content: GeneratedCv,
  format: CvFormat,
  corpus: Corpus,
): Promise<Buffer> {
  const photo = content.photo ? await profilePhoto(corpus) : undefined;
  return format === "pdf"
    ? renderPdf(content, photo)
    : renderDocx(content, photo);
}

/**
 * Freezes a draft CV (ticket 08): its PDF and DOCX rendered one last time and saved as
 * they are in `dir`, then its content locked. `false` for a CV that is not a draft
 * once written: nothing is written, and the files of a frozen CV stay untouched.
 */
export async function freezeCv(
  store: CvStore,
  cvId: number,
  corpus: Corpus,
  dir: string,
): Promise<boolean> {
  const cv = store.get(cvId);
  if (!cv?.content || cv.status !== "draft" || cv.generation !== "done") {
    return false;
  }
  const [pdf, docx] = await Promise.all([
    renderCv(cv.content, "pdf", corpus),
    renderCv(cv.content, "docx", corpus),
  ]);
  const files = writeCvFiles(dir, cvId, { pdf, docx });
  if (store.freeze(cvId, files)) return true;
  removeCvFiles(dir, files);
  return false;
}
