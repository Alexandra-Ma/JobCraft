import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createDirectCandidatureAction,
  freezeAndApplyAction,
} from "@/admin/candidature-actions";
import { candidatureStartFor } from "@/admin/candidature-start";
import { createSessionToken, sessionCookie } from "@/admin/session-token";
import { annonceStore } from "@/corpus/annonce-store";
import { candidatureStore } from "@/corpus/candidature-store";
import { cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import type { Annonce, CvSource } from "@/generator/cv";
import { generateCv } from "@/generator/generate";
import { demoProvider } from "@/generator/provider";

// Outside a Next request: the request's cookies, the redirect and the cache are faked.
const cookieJar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined,
  }),
}));
vi.mock("next/server", () => ({
  connection: async () => undefined,
  after: () => undefined,
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("next/cache", () => ({ refresh: () => undefined }));

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};

/** Where the action sends to, or what it says back. */
const run = async <Result>(action: () => Promise<Result>) => {
  try {
    return await action();
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("redirect:")) {
      return error.message.slice("redirect:".length);
    }
    throw error;
  }
};

const annonce: Annonce = {
  text: "Développeuse React chez Initech.",
  extraction: "pasted",
  title: "Développeuse React",
  company: "Initech",
  keywords: [],
};

/** A draft CV written by the demo provider for this source. */
const draft = (source: CvSource) =>
  generateCv(corpusStore().readComplete(), source, demoProvider, cvStore());

describe("où commence la Candidature d'un CV", () => {
  it("un CV né d'une Annonce : sa page, le CV choisi ; ensuite, sa Candidature", async () => {
    const annonceId = annonceStore().insert(annonce);
    const cvId = await draft({ kind: "annonce", annonce });
    corpusStore()
      .connection()
      .prepare("UPDATE cvs SET annonce_id = ? WHERE id = ?")
      .run(annonceId, cvId);
    const cv = cvStore().get(cvId);
    if (!cv) throw new Error("No CV.");

    expect(candidatureStartFor(cv)).toEqual({
      href: `/admin/annonces/${annonceId}?cv=${cvId}`,
    });

    const created = candidatureStore().createForAnnonce({
      annonceId,
      status: "a-envoyer",
    });
    if (!created.ok) throw new Error(created.refusal);
    expect(candidatureStartFor(cv)).toMatchObject({
      existing: { id: created.id },
    });
  });

  it("un CV né d'une Cible : une Candidature spontanée ; une copie : le choix du type", async () => {
    const cvId = await draft({
      kind: "cible",
      cible: { title: "Développeuse", keywords: [], company: "Hooli" },
    });
    const cv = cvStore().get(cvId);
    if (!cv) throw new Error("No CV.");

    expect(candidatureStartFor(cv)).toEqual({
      href: `/admin/candidatures/nouvelle?cv=${cvId}&type=spontanee`,
    });
    expect(candidatureStartFor({ id: 7 })).toEqual({
      href: "/admin/candidatures/nouvelle?cv=7",
    });
  });
});

describe("créer une Candidature spontanée ou une Transmission", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    vi.stubEnv("CVS_DIR", mkdtempSync(join(tmpdir(), "cvs-")));
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  });

  const create = (fields: Record<string, string>) =>
    run(() =>
      createDirectCandidatureAction(
        { count: 0 },
        form({ cv: "", status: "a-envoyer", sentAt: "", title: "", ...fields }),
      ),
    );

  it("une Transmission envoyée, avec un CV importé, ouvre sa fiche", async () => {
    const { id: cvId } = cvStore().importPdf("CV fait ailleurs");

    const address = await create({
      type: "transmission",
      recipient: "France Travail",
      cv: String(cvId),
      status: "envoyee",
      sentAt: "2026-10-30",
    });

    expect(address).toMatch(
      /^\/admin\/candidatures\/\d+\?cree=France%20Travail$/,
    );
    const id = Number(/candidatures\/(\d+)/.exec(String(address))?.[1]);
    expect(candidatureStore().get(id)).toMatchObject({
      type: "transmission",
      recipient: "France Travail",
      status: "envoyee",
      cv: { id: cvId, frozen: true },
    });
  });

  it("une spontanée envoyée avec un brouillon : le CV est figé d'abord", async () => {
    const cvId = await draft({
      kind: "cible",
      cible: { title: "Développeuse", keywords: [] },
    });

    const address = await create({
      type: "spontanee",
      recipient: "Globex",
      title: "Développeuse",
      cv: String(cvId),
      status: "envoyee",
      sentAt: "2026-10-30",
    });

    expect(address).toMatch(/^\/admin\/candidatures\/\d+\?cree=/);
    expect(cvStore().get(cvId)?.status).toBe("frozen");
  });

  it("refuse une Candidature sans destinataire, à côté du champ", async () => {
    expect(await create({ type: "spontanee", recipient: " " })).toMatchObject({
      errors: { recipient: expect.stringMatching(/obligatoire/) },
    });
  });
});

describe("figer et créer la Candidature", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    vi.stubEnv("CVS_DIR", mkdtempSync(join(tmpdir(), "cvs-")));
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  });

  it("fige le brouillon, puis ouvre sa Candidature, déjà envoyée", async () => {
    const cvId = await draft({
      kind: "cible",
      cible: { title: "Développeuse", keywords: [] },
    });

    expect(await run(() => freezeAndApplyAction(cvId))).toBe(
      `/admin/candidatures/nouvelle?cv=${cvId}&type=spontanee&envoyee`,
    );
    expect(cvStore().get(cvId)?.status).toBe("frozen");
  });
});
