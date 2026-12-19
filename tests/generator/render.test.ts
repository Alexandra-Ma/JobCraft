import JSZip from "jszip";
import { extractText, getDocumentProxy } from "unpdf";
import { describe, expect, it } from "vitest";
import { openCvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import type { CvSource, GeneratedCv } from "@/generator/cv";
import {
  cvFileName,
  cvLayout,
  detailsLine,
  fileNameOf,
  period,
} from "@/generator/cv-layout";
import { profilePhoto } from "@/generator/cv-photo";
import { generateCv } from "@/generator/generate";
import { demoProvider } from "@/generator/provider";
import { renderDocx } from "@/generator/render-docx";
import { renderPdf } from "@/generator/render-pdf";

const corpus = () => corpusStore().readComplete();
const store = () => openCvStore(corpusStore().connection());
const source: CvSource = {
  kind: "cible",
  cible: { title: "Développeuse React", keywords: ["React"] },
};

async function cv(): Promise<GeneratedCv> {
  const id = await generateCv(corpus(), source, demoProvider, store());
  const content = store().get(id)?.content;
  if (!content) throw new Error("No CV written.");
  return content;
}

/** The text of a PDF, as an ATS would read it. */
async function pdfText(pdf: Buffer): Promise<string> {
  const { text } = await extractText(
    await getDocumentProxy(new Uint8Array(pdf)),
    {
      mergePages: true,
    },
  );
  return text;
}

const entities: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
};

/** The lines of a DOCX, in order, as an ATS would read them: paragraphs and line breaks. */
async function docxParagraphs(docx: Buffer): Promise<string[]> {
  const zip = await JSZip.loadAsync(docx);
  const xml = (await zip.file("word/document.xml")?.async("string")) ?? "";
  return [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)]
    .flatMap(([paragraph]) =>
      [...paragraph.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>|<w:br\/>/g)]
        .map(([tag, text]) => (tag === "<w:br/>" ? "\n" : (text ?? "")))
        .join("")
        .replace(/&[a-z]+;/g, (entity) => entities[entity] ?? entity)
        .split("\n"),
    )
    .filter(Boolean);
}

/** Every line the template writes, in order. */
function expectedLines(content: GeneratedCv): string[] {
  const layout = cvLayout(content);
  return [
    layout.name,
    layout.title,
    ...layout.contacts,
    ...layout.sections.flatMap((section) => [
      section.heading,
      ...(section.text ? [section.text] : []),
      ...(section.entries ?? []).flatMap((entry) => [
        entry.title,
        detailsLine(entry),
        ...entry.bullets.map((bullet) => bullet.text),
      ]),
    ]),
  ];
}

/** Whether `parts` appear in `text` in this order. */
function inOrder(text: string, parts: string[]) {
  let from = 0;
  for (const part of parts) {
    const at = text.indexOf(part, from);
    if (at < 0) return part;
    from = at + part.length;
  }
  return true;
}

const flat = (text: string) => text.replace(/\s+/g, " ");

describe("Le template ATS", () => {
  it("écrit les dates en toutes lettres, sur un même format", () => {
    expect(period("2025-03")).toBe("Mars 2025 – aujourd'hui");
    expect(period("2020-01", "2023-12")).toBe("Janvier 2020 – Décembre 2023");
  });

  it("nomme le fichier d'après la candidate", async () => {
    const content = await cv();
    expect(cvFileName(content, "pdf")).toMatch(
      /^[A-Za-z]+(_[A-Za-z]+)*_CV\.pdf$/,
    );
    expect(
      cvFileName(
        { ...content, header: { ...content.header, name: "Élodie Le Gall" } },
        "docx",
      ),
    ).toBe("Elodie_Le_Gall_CV.docx");
  });

  it("ajoute l'entreprise à la fin du nom, quand elle est connue", () => {
    expect(fileNameOf("Élodie Le Gall", "pdf", "Crédit Agricole S.A.")).toBe(
      "Elodie_Le_Gall_CV_Credit_Agricole_S_A.pdf",
    );
    expect(fileNameOf("Élodie Le Gall", "pdf", " ?! ")).toBe(
      "Elodie_Le_Gall_CV.pdf",
    );
    expect(fileNameOf("Élodie Le Gall", "docx")).toBe("Elodie_Le_Gall_CV.docx");
  });

  it("le PDF se lit en entier, dans l'ordre des sections", async () => {
    const content = await cv();
    const text = flat(await pdfText(await renderPdf(content)));

    // The headings are shown in capitals: an ATS reads them without regard to case.
    const headings = new Set(cvLayout(content).sections.map((s) => s.heading));
    expect(
      inOrder(
        text,
        expectedLines(content).map((line) =>
          flat(headings.has(line) ? line.toUpperCase() : line),
        ),
      ),
    ).toBe(true);
    expect(text).toContain("PROFIL");
    expect(text).toContain("EXPÉRIENCE PROFESSIONNELLE");
    expect(text).toMatch(
      /[A-Z][a-zéû]+ \d{4} – (aujourd'hui|[A-Z][a-zéû]+ \d{4})/,
    );
  });

  it("le DOCX se lit en entier, un paragraphe par ligne du template, en-tête et pied vides", async () => {
    const content = await cv();
    const docx = await renderDocx(content);
    const paragraphs = await docxParagraphs(docx);

    expect(paragraphs).toEqual(expectedLines(content));
    const zip = await JSZip.loadAsync(docx);
    expect(
      Object.keys(zip.files).filter((name) => /header|footer/.test(name)),
    ).toEqual([]);
    expect(await zip.file("word/document.xml")?.async("string")).toContain(
      'w:ascii="Arial"',
    );
  });

  it("sans photo par défaut ; avec la photo demandée, une image dans le corps, et sous 2 Mo", async () => {
    const content = await cv();
    expect(content.photo).toBe(false);
    const photo = await profilePhoto(corpus());
    expect(photo?.format).toBe("jpg");

    const without = await renderPdf(content, photo);
    const withPhoto = await renderPdf({ ...content, photo: true }, photo);
    expect(without.includes("/Subtype /Image")).toBe(false);
    expect(withPhoto.includes("/Subtype /Image")).toBe(true);
    expect(withPhoto.length).toBeLessThan(2_000_000);
    // The text stays the same, the name still first.
    expect(flat(await pdfText(withPhoto)).startsWith(content.header.name)).toBe(
      true,
    );

    const docxWithPhoto = await renderDocx({ ...content, photo: true }, photo);
    const docx = await JSZip.loadAsync(docxWithPhoto);
    expect(
      Object.keys(docx.files).some((name) => name.startsWith("word/media/")),
    ).toBe(true);
    // The photo beside the name, in the banner's one table: the text still reads in order.
    expect(await docxParagraphs(docxWithPhoto)).toEqual(expectedLines(content));
    const plain = await JSZip.loadAsync(await renderDocx(content, photo));
    expect(
      Object.keys(plain.files).some((name) => name.startsWith("word/media/")),
    ).toBe(false);
    expect(
      await plain.file("word/document.xml")?.async("string"),
    ).not.toContain("<w:tbl>");
  });
});
