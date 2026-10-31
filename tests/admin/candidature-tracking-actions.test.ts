import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  changeStatusAction,
  deleteCandidatureAction,
  relanceAction,
  undoChangeAction,
} from "@/admin/candidature-tracking-actions";
import { createSessionToken, sessionCookie } from "@/admin/session-token";
import { annonceStore } from "@/corpus/annonce-store";
import { candidatureStore } from "@/corpus/candidature-store";
import { cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import type { Annonce } from "@/generator/cv";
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

const annonce: Annonce = {
  text: "Développeuse React chez Initrode. React.",
  extraction: "pasted",
  title: "Développeuse React",
  company: "Initrode",
  keywords: ["React"],
};

/** A Candidature to send, with a draft CV written by the demo provider. */
const withDraft = async () => {
  const annonceId = annonceStore().insert(annonce);
  const cvId = await generateCv(
    corpusStore().readComplete(),
    { kind: "annonce", annonce },
    demoProvider,
    cvStore(),
  );
  const created = candidatureStore().createForAnnonce({
    annonceId,
    cvId,
    status: "a-envoyer",
  });
  if (!created.ok) throw new Error(created.refusal);
  return { annonceId, cvId, id: created.id };
};

describe("suivre une Candidature", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    vi.stubEnv("CVS_DIR", mkdtempSync(join(tmpdir(), "cvs-")));
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  });

  it("refuse d'envoyer avec un brouillon, sauf à le figer d'abord", async () => {
    const { id, cvId } = await withDraft();
    const change = (freeze: string) =>
      changeStatusAction(
        id,
        { count: 0 },
        form({ status: "envoyee", declaredAt: "2026-10-29", freeze }),
      );

    expect((await change("")).error).toMatch(/brouillon/);
    const done = await change("1");

    expect(done.done?.message).toBe("Statut changé : envoyée.");
    expect(cvStore().get(cvId)?.status).toBe("frozen");
    expect(candidatureStore().get(id)?.sentAt).toBe("2026-10-29");
  });

  it("relance deux fois, puis annule la seconde relance", async () => {
    const { id } = await withDraft();
    await changeStatusAction(
      id,
      { count: 0 },
      form({ status: "envoyee", declaredAt: "2026-10-20", freeze: "1" }),
    );
    await relanceAction(id, { count: 0 }, form({ relanceAt: "2026-10-27" }));
    const second = await relanceAction(
      id,
      { count: 0 },
      form({ relanceAt: "" }),
    );
    if (!second.done) throw new Error(second.error);

    expect(await undoChangeAction(second.done.eventId)).toEqual({ ok: true });
    expect(candidatureStore().relances(id)).toEqual(["2026-10-27"]);
    expect(await undoChangeAction(second.done.eventId)).toEqual({ ok: false });
  });

  it("supprime la Candidature, revient à la Liste ; son Annonce est à traiter", async () => {
    const { id, annonceId } = await withDraft();

    await expect(deleteCandidatureAction(id)).rejects.toThrow(
      /^redirect:\/admin\/candidatures\?supprime=D%C3%A9veloppeuse/,
    );
    expect(candidatureStore().get(id)).toBeUndefined();
    expect(annonceStore().get(annonceId)?.status).toBe("a-traiter");
  });
});
