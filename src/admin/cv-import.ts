import { importRefusal, writeCvFile } from "@/corpus/cv-files";
import type { CvStore } from "@/corpus/cv-store";

/** What a dropped CV gives: the new CV, or why not, by field (`name`, `file`). */
export type ImportResult =
  | { id: number; name: string }
  | { errors: Record<string, string> };

/**
 * Drops a CV made elsewhere (ticket 09): a PDF of 5 Mo at most, named. Saved in `dir`
 * as it is, frozen by nature; nothing is kept when the file cannot be written.
 */
export function importCv(
  store: CvStore,
  dir: string,
  name: string,
  bytes: Uint8Array | undefined,
): ImportResult {
  const errors: Record<string, string> = {};
  const trimmed = name.trim();
  if (!trimmed) errors.name = "Le nom du CV est obligatoire.";
  const refusal = bytes ? importRefusal(bytes) : "Choisissez un fichier PDF.";
  if (refusal) errors.file = refusal;
  if (!bytes || Object.keys(errors).length > 0) return { errors };
  const cv = store.importPdf(trimmed);
  try {
    writeCvFile(dir, cv.file, bytes);
  } catch (error) {
    store.remove(cv.id);
    throw error;
  }
  return { id: cv.id, name: trimmed };
}
