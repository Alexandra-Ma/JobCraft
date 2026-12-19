import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { importCv } from "@/admin/cv-import";
import { createSessionToken, sessionCookie } from "@/admin/session-token";
import { GET } from "@/app/admin/cv-fichiers/[id]/[format]/route";
import { candidatureStore } from "@/corpus/candidature-store";
import { cvsDir } from "@/corpus/cv-files";
import { cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import type { Annonce } from "@/generator/cv";
import { generateCv } from "@/generator/generate";
import { demoProvider } from "@/generator/provider";

// Outside a Next request: the request's cookies are given here.
const cookieJar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined,
  }),
}));
vi.mock("next/server", () => ({ connection: async () => undefined }));

const annonce: Annonce = {
  text: "Développeuse React chez Crédit Agricole. React.",
  extraction: "pasted",
  title: "Développeuse React",
  company: "Crédit Agricole",
  keywords: ["React"],
};
const pdf = new TextEncoder().encode("%PDF-1.7\n% un CV fait ailleurs\n%%EOF");

/** The name a download is saved under. */
const fileName = async (cvId: number, query = "") => {
  const response = await GET(
    new Request(`http://localhost/admin/cv-fichiers/${cvId}/pdf${query}`),
    { params: Promise.resolve({ id: String(cvId), format: "pdf" }) },
  );
  expect(response.status).toBe(200);
  return response.headers.get("content-disposition");
};

const imported = () => {
  const result = importCv(cvStore(), cvsDir(), "CV Canva", pdf);
  if ("errors" in result) throw new Error("Refused.");
  return result.id;
};

const direct = (recipient: string, cvId?: number) => {
  const created = candidatureStore().createDirect({
    type: "spontanee",
    recipient,
    ...(cvId === undefined ? {} : { cvId }),
    status: "a-envoyer",
  });
  if (!created.ok) throw new Error(created.refusal);
  return created.id;
};

describe("Le nom du fichier d'un CV", () => {
  beforeEach(() => {
    cookieJar.clear();
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    vi.stubEnv("CVS_DIR", mkdtempSync(join(tmpdir(), "cvs-")));
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  });

  it("porte l'entreprise de l'Annonce pour laquelle il est écrit", async () => {
    const cvId = await generateCv(
      corpusStore().readComplete(),
      { kind: "annonce", annonce },
      demoProvider,
      cvStore(),
    );

    expect(await fileName(cvId)).toMatch(
      /^attachment; filename="[A-Za-z_]+_CV_Credit_Agricole\.pdf"$/,
    );
    expect(await fileName(cvId, "?apercu")).toMatch(
      /^inline; filename="[A-Za-z_]+_CV_Credit_Agricole\.pdf"$/,
    );
  });

  it("n'en porte pas pour un CV importé, téléchargé depuis sa page", async () => {
    expect(await fileName(imported())).toMatch(
      /filename="[A-Za-z_]+_CV\.pdf"$/,
    );
  });

  it("porte le destinataire de la Candidature d'où il est téléchargé", async () => {
    const cvId = imported();
    const candidature = direct("Globex", cvId);

    expect(await fileName(cvId, `?candidature=${candidature}`)).toMatch(
      /filename="[A-Za-z_]+_CV_Globex\.pdf"$/,
    );
  });

  it("ne prend pas le nom d'une Candidature qui n'a pas ce CV", async () => {
    const cvId = imported();
    const other = direct("Initech");

    for (const query of [`?candidature=${other}`, "?candidature=x"]) {
      expect(await fileName(cvId, query)).toMatch(
        /filename="[A-Za-z_]+_CV\.pdf"$/,
      );
    }
  });
});
