import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import sharp from "sharp";
import { uploadsDir, uploadsPath } from "@/corpus/images";
import type { Corpus } from "@/corpus/schema";

/** The Profile's photo, read by the server: PNG or JPEG, what both formats embed. */
export type CvPhoto = { data: Buffer; format: "png" | "jpg" };

/** The format of an image by its first bytes: only PNG and JPEG go in a CV. */
function formatOf(bytes: Buffer): CvPhoto["format"] | undefined {
  if (bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) {
    return "png";
  }
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
    return "jpg";
  }
  return undefined;
}

/** Where the Profile's photo is read from. */
function photoPath(corpus: Corpus): string {
  const src = corpus.profile.photo.src;
  return src.startsWith(`${uploadsPath}/`)
    ? join(/*turbopackIgnore: true*/ uploadsDir(), basename(src))
    : join(/*turbopackIgnore: true*/ process.cwd(), "public", src);
}

/** Whether the Profile's photo can go in a CV: it exists, in PNG or JPEG. */
export function photoUsable(corpus: Corpus): boolean {
  try {
    return formatOf(readFileSync(photoPath(corpus))) !== undefined;
  } catch {
    return false;
  }
}

/** Wide enough for about 2.5 cm in the document, light enough to stay far below 2 MB. */
const photoPixels = 300;

/**
 * The Profile's photo for a CV: an image uploaded from the Backoffice, or one of the
 * site's (`public/`), reduced to a small JPEG. `undefined` when it cannot be read or
 * is neither PNG nor JPEG: the CV goes without it.
 */
export async function profilePhoto(
  corpus: Corpus,
): Promise<CvPhoto | undefined> {
  try {
    const original = readFileSync(photoPath(corpus));
    if (!formatOf(original)) return undefined;
    const data = await sharp(original)
      .resize({ width: photoPixels, withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 85 })
      .toBuffer();
    return { data, format: "jpg" };
  } catch {
    return undefined;
  }
}
