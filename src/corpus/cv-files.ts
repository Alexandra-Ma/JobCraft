import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

/** The formats a CV is sent in. */
export const cvFormats = ["pdf", "docx"] as const;

export type CvFormat = (typeof cvFormats)[number];

/** A frozen CV's files, by their names in the folder of the CV. */
export type CvFiles = Record<CvFormat, string>;

/**
 * The folder of the CV files: `CVS_DIR`, otherwise `cvs/` next to the database
 * (`~/data/cv/cvs/` in production), private, outside the site's folder.
 */
export function cvsDir(): string {
  if (process.env.CVS_DIR) return process.env.CVS_DIR;
  const database = process.env.DATABASE_PATH;
  if (!database || database === ":memory:") {
    throw new Error("CVS_DIR n'est pas défini (ni DATABASE_PATH).");
  }
  return join(dirname(database), "cvs");
}

/**
 * Writes a frozen CV's files as they are, `<id>.pdf` and `<id>.docx`: a change of
 * template later never changes a CV already sent.
 */
export function writeCvFiles(
  dir: string,
  cvId: number,
  files: Record<CvFormat, Uint8Array>,
): CvFiles {
  mkdirSync(dir, { recursive: true });
  const names = { pdf: `${cvId}.pdf`, docx: `${cvId}.docx` };
  for (const format of cvFormats) {
    // Written aside, then renamed: never half a file under its name.
    const path = join(dir, names[format]);
    writeFileSync(`${path}.tmp`, files[format]);
    renameSync(`${path}.tmp`, path);
  }
  return names;
}

export function readCvFile(dir: string, name: string): Buffer {
  return readFileSync(join(dir, name));
}

/** Removes a CV's files, those that are still there. */
export function removeCvFiles(dir: string, files: CvFiles) {
  for (const format of cvFormats)
    rmSync(join(dir, files[format]), { force: true });
}
