import {
  Document,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import type { GeneratedCv } from "./cv";
import { cvLayout } from "./cv-layout";
import type { CvPhoto } from "./cv-photo";

// One standard font, three sizes (half-points): 16 pt for the name, 14 pt for the
// headings, 11 pt for the rest; margins of 1.9 cm, in twips (`docs/regles-ats.md`).
const font = "Arial";
const body = 22;
const heading = 28;
const nameSize = 32;
const margin = 1077;

/** The width of the photo in the document, in pixels at 96 dpi (about 2.5 cm). */
const photoWidth = 96;

/** A PNG's or a JPEG's width and height, read from its header. */
function imageSize(photo: CvPhoto): { width: number; height: number } {
  const bytes = photo.data;
  if (photo.format === "png") {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  // JPEG: the first « start of frame » marker carries the size.
  let offset = 2;
  while (offset < bytes.length) {
    const marker = bytes[offset + 1] ?? 0;
    const length = bytes.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xc3) {
      return {
        height: bytes.readUInt16BE(offset + 5),
        width: bytes.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + length;
  }
  return { width: 1, height: 1 };
}

const text = (
  value: string,
  style: { bold?: boolean; italics?: boolean; size?: number } = {},
) => new TextRun({ text: value, font, size: style.size ?? body, ...style });

/**
 * The CV as a DOCX, by code: one column, real paragraphs in reading order, Word's
 * header and footer left empty, round bullets, the photo only if asked for, in the
 * body. Deterministic for a given CV.
 */
export function renderDocx(cv: GeneratedCv, photo?: CvPhoto): Promise<Buffer> {
  const layout = cvLayout(cv);
  const children: Paragraph[] = [];

  if (layout.photo && photo) {
    const size = imageSize(photo);
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new ImageRun({
            type: photo.format,
            data: photo.data,
            transformation: {
              width: photoWidth,
              height: Math.round((photoWidth * size.height) / size.width),
            },
          }),
        ],
      }),
    );
  }
  children.push(
    new Paragraph({
      children: [text(layout.name, { bold: true, size: nameSize })],
    }),
    new Paragraph({
      spacing: { after: 80 },
      children: [text(layout.title, { bold: true })],
    }),
    ...layout.contacts.map(
      (contact) => new Paragraph({ children: [text(contact)] }),
    ),
  );
  for (const section of layout.sections) {
    children.push(
      new Paragraph({
        spacing: { before: 280, after: 80 },
        keepNext: true,
        children: [text(section.heading, { bold: true, size: heading })],
      }),
    );
    if (section.text) {
      children.push(new Paragraph({ children: [text(section.text)] }));
    }
    for (const entry of section.entries ?? []) {
      children.push(
        new Paragraph({
          spacing: { before: 120 },
          keepNext: true,
          children: [text(entry.title, { bold: true })],
        }),
        new Paragraph({
          keepNext: entry.bullets.length > 0,
          children: [text(entry.details, { italics: true })],
        }),
        ...entry.bullets.map(
          (bullet) =>
            new Paragraph({
              numbering: { reference: "bullets", level: 0 },
              children: [text(bullet.text)],
            }),
        ),
      );
    }
  }

  return Packer.toBuffer(
    new Document({
      creator: layout.name,
      title: `${layout.name} – CV`,
      styles: { default: { document: { run: { font, size: body } } } },
      numbering: {
        config: [
          {
            reference: "bullets",
            levels: [
              {
                level: 0,
                format: LevelFormat.BULLET,
                text: "•",
                style: {
                  paragraph: { indent: { left: 360, hanging: 240 } },
                },
              },
            ],
          },
        ],
      },
      sections: [
        {
          properties: {
            page: {
              margin: {
                top: margin,
                right: margin,
                bottom: margin,
                left: margin,
              },
            },
          },
          children,
        },
      ],
    }),
  );
}
