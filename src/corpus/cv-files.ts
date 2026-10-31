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

/**
 * A frozen CV's files, by their names in the folder of the CV: a CV généré has both,
 * a CV importé its PDF only (ticket 09).
 */
export type CvFiles = { pdf: string; docx?: string };

/** The largest PDF a CV importé can be. */
export const maxImportBytes = 5 * 1024 * 1024;

/** Why a file cannot be a CV importé, if it cannot: a PDF of 5 Mo at most. */
export function importRefusal(bytes: Uint8Array): string | undefined {
  if (bytes.byteLength === 0) return "Le fichier est vide.";
  if (bytes.byteLength > maxImportBytes) {
    return "Fichier trop lourd\u00a0: 5\u00a0Mo au maximum.";
  }
  // What the file is, whatever its name or the browser say.
  if (Buffer.from(bytes.subarray(0, 5)).toString("latin1") !== "%PDF-") {
    return "Ce fichier n'est pas un PDF.";
  }
  return undefined;
}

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
): Required<CvFiles> {
  const names = { pdf: `${cvId}.pdf`, docx: `${cvId}.docx` };
  for (const format of cvFormats) {
    writeCvFile(dir, names[format], files[format]);
  }
  return names;
}

/** Writes one file of a CV, aside then renamed: never half a file under its name. */
export function writeCvFile(dir: string, name: string, bytes: Uint8Array) {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, name);
  writeFileSync(`${path}.tmp`, bytes);
  renameSync(`${path}.tmp`, path);
}

export function readCvFile(dir: string, name: string): Buffer {
  return readFileSync(join(dir, name));
}

/** Removes a CV's files, those that are still there. */
export function removeCvFiles(dir: string, files: CvFiles) {
  for (const name of [files.pdf, files.docx]) {
    if (name) rmSync(join(dir, name), { force: true });
  }
}
