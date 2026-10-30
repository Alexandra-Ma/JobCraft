import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import sharp from "sharp";
import { uploadsDir, uploadsPath } from "@/corpus/images";
import type { Corpus } from "@/corpus/schema";
import { cvColors } from "./cv-layout";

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

/** A disc the size of the photo: what stays of it once cut round. */
const disc = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${photoPixels}" height="${photoPixels}"><circle cx="${photoPixels / 2}" cy="${photoPixels / 2}" r="${photoPixels / 2}"/></svg>`,
);

/**
 * The Profile's photo for a CV: an image uploaded from the Backoffice, or one of the
 * site's (`public/`), cut square then round on the banner's colour, as a small JPEG:
 * round in the PDF and in Word alike. `undefined` when it cannot be read or is
 * neither PNG nor JPEG: the CV goes without it.
 */
export async function profilePhoto(
  corpus: Corpus,
): Promise<CvPhoto | undefined> {
  try {
    const original = readFileSync(photoPath(corpus));
    if (!formatOf(original)) return undefined;
    const round = await sharp(original)
      .resize({
        width: photoPixels,
        height: photoPixels,
        fit: "cover",
        position: "attention",
      })
      .composite([{ input: disc, blend: "dest-in" }])
      .png()
      .toBuffer();
    const data = await sharp(round)
      .flatten({ background: cvColors.banner })
      .jpeg({ quality: 85 })
      .toBuffer();
    return { data, format: "jpg" };
  } catch {
    return undefined;
  }
}
