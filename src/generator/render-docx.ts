import {
  BorderStyle,
  Document,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableBorders,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlignTable,
  WidthType,
} from "docx";
import type { GeneratedCv } from "./cv";
import { cvColors, cvLayout } from "./cv-layout";
import type { CvPhoto } from "./cv-photo";

// One standard font, three sizes (half-points): 16 pt for the name, 14 pt for the
// headings, 11 pt for the rest; margins of 1.9 cm, in twips (`docs/regles-ats.md`).
const font = "Arial";
const body = 22;
const heading = 28;
const nameSize = 32;
const margin = 1077;
/** The width of the text on an A4 page, in twips. */
const textWidth = 11906 - 2 * margin;

/** A colour of the template, as Word writes it: hexadecimal, without « # ». */
const hex = (color: string) => color.replace("#", "").toUpperCase();
const banner = {
  type: ShadingType.CLEAR,
  color: "auto",
  fill: hex(cvColors.banner),
};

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
  style: {
    bold?: boolean;
    italics?: boolean;
    size?: number;
    color?: string;
    allCaps?: boolean;
    /** Starts a new line within the paragraph. */
    break?: number;
  } = {},
) =>
  new TextRun({
    text: value,
    font,
    size: style.size ?? body,
    ...style,
    color: hex(style.color ?? cvColors.text),
  });

/** An edge of the banner without a photo: the banner's colour, for padding. */
const edge = (space: number) => ({
  style: BorderStyle.SINGLE,
  size: 6,
  color: hex(cvColors.banner),
  space,
});

/**
 * The banner: name, title and contacts on pale blue, one paragraph, one line each.
 * Without a photo, the paragraph is shaded and framed in the banner's colour, one
 * column; with one, a single-row table without borders puts the photo beside the
 * name (Alexandra's decision of 2026-10-30, `docs/regles-ats.md`).
 */
function bannerOf(
  layout: ReturnType<typeof cvLayout>,
  photo: CvPhoto | undefined,
): (Paragraph | Table)[] {
  const lines = [
    text(layout.name, { bold: true, size: nameSize, color: cvColors.name }),
    text(layout.title, { bold: true, break: 1 }),
    ...layout.contacts.map((contact) =>
      text(contact, { color: cvColors.muted, break: 1 }),
    ),
  ];
  if (!(layout.photo && photo)) {
    return [
      new Paragraph({
        shading: banner,
        border: {
          top: edge(10),
          bottom: edge(10),
          left: edge(12),
          right: edge(12),
        },
        children: lines,
      }),
    ];
  }
  const identity = [new Paragraph({ children: lines })];
  const size = imageSize(photo);
  const cell = { top: 280, bottom: 280, left: 280, right: 280 };
  const photoCell = 1900;
  return [
    new Table({
      layout: TableLayoutType.FIXED,
      width: { size: textWidth, type: WidthType.DXA },
      columnWidths: [photoCell, textWidth - photoCell],
      borders: TableBorders.NONE,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: photoCell, type: WidthType.DXA },
              shading: banner,
              margins: { ...cell, right: 0 },
              verticalAlign: VerticalAlignTable.CENTER,
              children: [
                new Paragraph({
                  children: [
                    new ImageRun({
                      type: photo.format,
                      data: photo.data,
                      transformation: {
                        width: photoWidth,
                        height: Math.round(
                          (photoWidth * size.height) / size.width,
                        ),
                      },
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: textWidth - photoCell, type: WidthType.DXA },
              shading: banner,
              margins: cell,
              verticalAlign: VerticalAlignTable.CENTER,
              children: identity,
            }),
          ],
        }),
      ],
    }),
  ];
}

/**
 * The CV as a DOCX, by code: the banner, then one column of real paragraphs in
 * reading order, Word's header and footer left empty, round bullets, the photo only
 * if asked for, in the body. Deterministic for a given CV.
 */
export function renderDocx(cv: GeneratedCv, photo?: CvPhoto): Promise<Buffer> {
  const layout = cvLayout(cv);
  const children: (Paragraph | Table)[] = bannerOf(layout, photo);

  for (const section of layout.sections) {
    children.push(
      new Paragraph({
        spacing: { before: 320, after: 100 },
        keepNext: true,
        border: {
          bottom: {
            style: BorderStyle.SINGLE,
            size: 6,
            color: hex(cvColors.line),
            space: 3,
          },
        },
        // The heading stays written as is (« Expérience professionnelle »), shown
        // in capitals.
        children: [
          text(section.heading, {
            bold: true,
            size: heading,
            color: cvColors.accent,
            allCaps: true,
          }),
        ],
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
          children: [
            text(entry.organization, { italics: true, color: cvColors.accent }),
            text(`, ${entry.details}`, {
              italics: true,
              color: cvColors.muted,
            }),
          ],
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
                  run: { color: hex(cvColors.accent) },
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
