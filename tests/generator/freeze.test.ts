import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readCvFile, removeCvFiles } from "@/corpus/cv-files";
import { openCvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import type { CvSource } from "@/generator/cv";
import { freezeCv } from "@/generator/freeze";
import { generateCv } from "@/generator/generate";
import { demoProvider } from "@/generator/provider";

const corpus = () => corpusStore().readComplete();
const store = () => openCvStore(corpusStore().connection());
const source: CvSource = {
  kind: "cible",
  cible: { title: "Développeuse React", keywords: ["React"] },
};
const folder = () => mkdtempSync(join(tmpdir(), "cvs-"));

/** A draft CV, written. */
const written = () => generateCv(corpus(), source, demoProvider, store());

describe("Figer un CV", () => {
  it("enregistre le PDF et le DOCX, puis refuse toute modification du contenu", async () => {
    const dir = folder();
    const id = await written();
    const content = store().get(id)?.content;
    if (!content) throw new Error("No CV written.");

    expect(await freezeCv(store(), id, corpus(), dir)).toBe(true);

    const cv = store().get(id);
    expect(cv).toMatchObject({
      status: "frozen",
      files: { pdf: `${id}.pdf`, docx: `${id}.docx` },
    });
    expect(cv?.frozenAt).toBeDefined();
    expect(readCvFile(dir, `${id}.pdf`).subarray(0, 5).toString()).toBe(
      "%PDF-",
    );
    // A DOCX is a zip.
    expect(readCvFile(dir, `${id}.docx`).subarray(0, 2).toString()).toBe("PK");
    expect(store().saveEdit(id, "Autre nom", content)).toBe(false);
    expect(store().get(id)?.content).toEqual(content);
    expect(
      store()
        .journal(id)
        .map((event) => event.type),
    ).toContain("frozen");
  });

  it("garde ses fichiers tels quels : figer de nouveau ne les réécrit pas", async () => {
    const dir = folder();
    const id = await written();
    await freezeCv(store(), id, corpus(), dir);
    // What was sent, whatever the template has become since.
    const sent = Buffer.from("le PDF tel qu'envoyé");
    writeFileSync(join(dir, `${id}.pdf`), sent);

    expect(await freezeCv(store(), id, corpus(), dir)).toBe(false);
    expect(readCvFile(dir, `${id}.pdf`)).toEqual(sent);
  });

  it("ne fige ni un CV en cours de génération, ni un CV inconnu, et n'écrit rien", async () => {
    const dir = folder();
    const running = store().start(source, "En cours");

    expect(await freezeCv(store(), running, corpus(), dir)).toBe(false);
    expect(await freezeCv(store(), 99_999, corpus(), dir)).toBe(false);
    expect(existsSync(join(dir, `${running}.pdf`))).toBe(false);
  });

  it("garde le nom modifiable, et seulement le nom", async () => {
    const id = await written();
    expect(store().rename(id, "Brouillon")).toBe(false);
    await freezeCv(store(), id, corpus(), folder());

    expect(store().rename(id, "Acme · envoyé le 30")).toBe(true);
    expect(store().get(id)?.name).toBe("Acme · envoyé le 30");
  });
});

describe("Dupliquer un CV figé", () => {
  it("crée un brouillon « Copie de … », lié au CV d'origine, sans Annonce ni Cible ni rapport", async () => {
    const id = await written();
    const dir = folder();
    await freezeCv(store(), id, corpus(), dir);
    const original = store().get(id);

    const copyId = store().duplicate(id);
    if (copyId === undefined) throw new Error("Not duplicated.");
    const copy = store().get(copyId);

    expect(copy).toMatchObject({
      name: `Copie de ${original?.name}`,
      status: "draft",
      generation: "done",
      content: original?.content,
      copiedFrom: { id, name: original?.name },
    });
    expect(copy?.source).toBeUndefined();
    expect(copy?.report).toBeUndefined();
    expect(copy?.files).toBeUndefined();
    expect(
      store()
        .journal(copyId)
        .map((event) => event.type),
    ).toEqual(["duplicated"]);
    // The copy is a draft: it changes, the original does not.
    if (!copy?.content) throw new Error("No content.");
    expect(store().saveEdit(copyId, "Copie revue", copy.content)).toBe(true);
    expect(store().get(id)?.status).toBe("frozen");
  });

  it("refuse un brouillon", async () => {
    expect(store().duplicate(await written())).toBeUndefined();
  });

  it("une copie survit à la suppression de son original, sans lien", async () => {
    const id = await written();
    const dir = folder();
    await freezeCv(store(), id, corpus(), dir);
    const copyId = store().duplicate(id);
    if (copyId === undefined) throw new Error("Not duplicated.");
    const files = store().get(id)?.files;
    if (!files) throw new Error("No files.");

    store().remove(id);
    removeCvFiles(dir, files);

    expect(store().get(id)).toBeUndefined();
    expect(existsSync(join(dir, files.pdf))).toBe(false);
    expect(existsSync(join(dir, `${id}.docx`))).toBe(false);
    expect(store().get(copyId)?.copiedFrom).toBeUndefined();
    expect(store().get(copyId)?.content).toBeDefined();
  });
});
