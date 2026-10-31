import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { importCv } from "@/admin/cv-import";
import { createSessionToken, sessionCookie } from "@/admin/session-token";
import { GET } from "@/app/admin/cv-fichiers/[id]/[format]/route";
import { POST } from "@/app/admin/cv-fichiers/route";
import { maxImportBytes } from "@/corpus/cv-files";
import { openCvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";

// Outside a Next request: the request's cookies are given here.
const cookieJar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined,
  }),
}));
vi.mock("next/server", () => ({ connection: async () => undefined }));

const store = () => openCvStore(corpusStore().connection());
const folder = () => mkdtempSync(join(tmpdir(), "cvs-"));
const pdf = new TextEncoder().encode("%PDF-1.7\n% un CV fait ailleurs\n%%EOF");

describe("Déposer un CV fait ailleurs", () => {
  it("garde le PDF tel quel, en CV importé figé, sans contenu ni rapport", () => {
    const dir = folder();
    const result = importCv(store(), dir, "  CV Canva 2026  ", pdf);
    if ("errors" in result) throw new Error("Refused.");

    const cv = store().get(result.id);
    expect(cv).toMatchObject({
      name: "CV Canva 2026",
      origin: "imported",
      status: "frozen",
      files: { pdf: `${result.id}.pdf` },
    });
    expect(cv?.content).toBeUndefined();
    expect(cv?.report).toBeUndefined();
    expect(cv?.files?.docx).toBeUndefined();
    expect(readFileSync(join(dir, `${result.id}.pdf`))).toEqual(
      Buffer.from(pdf),
    );
    expect(
      store()
        .journal(result.id)
        .map((event) => event.type),
    ).toEqual(["imported"]);
    // Frozen by nature: nothing to duplicate.
    expect(store().duplicate(result.id)).toBeUndefined();
  });

  it("refuse un fichier qui n'est pas un PDF, quel que soit son nom", () => {
    const dir = folder();
    const before = store().list().length;
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);

    expect(importCv(store(), dir, "Faux PDF", png)).toEqual({
      errors: { file: "Ce fichier n'est pas un PDF." },
    });
    expect(store().list()).toHaveLength(before);
  });

  it("refuse un PDF trop lourd, un fichier absent, un nom vide", () => {
    const dir = folder();
    const heavy = new Uint8Array(maxImportBytes + 1);
    heavy.set(pdf);

    expect(importCv(store(), dir, "Lourd", heavy)).toEqual({
      errors: { file: "Fichier trop lourd : 5 Mo au maximum." },
    });
    expect(importCv(store(), dir, " ", undefined)).toEqual({
      errors: {
        name: "Le nom du CV est obligatoire.",
        file: "Choisissez un fichier PDF.",
      },
    });
  });
});

describe("Le fichier d'un CV importé, réservé au Backoffice", () => {
  beforeEach(() => {
    cookieJar.clear();
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    vi.stubEnv("CVS_DIR", folder());
  });

  const logIn = () =>
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  const fileRequest = (id: number, format: string) =>
    GET(new Request(`http://localhost/admin/cv-fichiers/${id}/${format}`), {
      params: Promise.resolve({ id: String(id), format }),
    });
  const deposit = () => {
    const body = new FormData();
    body.set("name", "CV déposé");
    body.set("file", new File([pdf], "cv.pdf", { type: "application/pdf" }));
    return POST(
      new Request("http://localhost/admin/cv-fichiers", {
        method: "POST",
        body,
      }),
    );
  };

  it("ne se dépose pas sans session", async () => {
    const before = store().list().length;
    const response = await deposit();

    expect(response.status).toBe(401);
    expect(store().list()).toHaveLength(before);
  });

  it("ne se sert jamais sans session ; avec, en PDF seulement", async () => {
    logIn();
    const response = await deposit();
    expect(response.status).toBe(201);
    const { id } = await response.json();

    const served = await fileRequest(id, "pdf");
    expect(served.headers.get("content-type")).toBe("application/pdf");
    expect(Buffer.from(await served.arrayBuffer())).toEqual(Buffer.from(pdf));
    expect((await fileRequest(id, "docx")).status).toBe(404);

    cookieJar.clear();
    const refused = await fileRequest(id, "pdf");
    expect(refused.status).toBe(401);
    expect(refused.headers.get("content-type")).not.toBe("application/pdf");
  });
});
