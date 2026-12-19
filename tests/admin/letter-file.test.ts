import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  changeStatusAction,
  deleteCandidatureAction,
  undoChangeAction,
} from "@/admin/candidature-tracking-actions";
import { saveCoverTextsAction } from "@/admin/cover-text-actions";
import { createSessionToken, sessionCookie } from "@/admin/session-token";
import { annonceStore } from "@/corpus/annonce-store";
import { candidatureStore } from "@/corpus/candidature-store";
import { coverTextStore } from "@/corpus/cover-text-store";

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

let dir = "";

/** A Candidature to send, with a letter written: complete, or with a Passage left. */
const withLetter = (text = "Madame, Monsieur,\n\nMa lettre.\n\nAlexandra") => {
  const annonceId = annonceStore().insert({
    text: "Développeuse React chez Initrode.",
    extraction: "pasted",
    title: `Développeuse React ${Math.random()}`,
    company: "Initrode",
    keywords: [],
  });
  const created = candidatureStore().createForAnnonce({
    annonceId,
    status: "a-envoyer",
  });
  if (!created.ok) throw new Error(created.refusal);
  coverTextStore().start(created.id, "letter");
  coverTextStore().finish(created.id, "letter", {
    text,
    report: { facts: [], removed: [] },
    model: "scripted",
    inputTokens: 0,
    outputTokens: 0,
  });
  return created.id;
};

const move = (id: number, status: string) =>
  changeStatusAction(
    id,
    { count: 0 },
    form({ status, declaredAt: "2026-12-19" }),
  );

const kept = (id: number) => coverTextStore().get(id, "letter")?.file;

describe("la lettre d'une Candidature partie", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    dir = mkdtempSync(join(tmpdir(), "cvs-"));
    vi.stubEnv("CVS_DIR", dir);
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  });

  it("à l'envoi, son PDF est rendu une dernière fois et gardé tel quel", async () => {
    const id = withLetter();
    expect(kept(id)).toBeUndefined();

    expect((await move(id, "envoyee")).error).toBeUndefined();

    const file = kept(id);
    expect(file).toBe(`lettre-${id}.pdf`);
    expect(
      readFileSync(join(dir, file ?? ""))
        .subarray(0, 5)
        .toString("latin1"),
    ).toBe("%PDF-");
    // A later change of status keeps the same file.
    await move(id, "entretien");
    expect(kept(id)).toBe(file);
  });

  it("de retour à « à envoyer », le fichier gardé s'en va : la lettre se corrige", async () => {
    const id = withLetter();
    await move(id, "envoyee");
    const file = kept(id) ?? "";

    await move(id, "a-envoyer");

    expect(kept(id)).toBeUndefined();
    expect(existsSync(join(dir, file))).toBe(false);
  });

  it("« Annuler » un envoi rend aussi la lettre modifiable", async () => {
    const id = withLetter();
    const sent = await move(id, "envoyee");
    const file = kept(id) ?? "";

    expect(await undoChangeAction(sent.done?.eventId ?? 0)).toEqual({
      ok: true,
    });

    expect(candidatureStore().get(id)?.status).toBe("a-envoyer");
    expect(kept(id)).toBeUndefined();
    expect(existsSync(join(dir, file))).toBe(false);
  });

  it("une lettre qui garde un Passage à compléter part sans fichier", async () => {
    const id = withLetter("Madame, Monsieur,\n\n[À compléter : pourquoi]");

    expect((await move(id, "envoyee")).error).toBeUndefined();

    expect(kept(id)).toBeUndefined();
  });

  it("une fois partie, ni Précisions ni textes ne s'enregistrent", async () => {
    const id = withLetter();
    await move(id, "envoyee");

    const state = await saveCoverTextsAction(
      id,
      { submission: 0 },
      form({ precisions: "Après coup.", letter: "Autre lettre." }),
    );

    expect(state.errors?.[""]).toContain("n'est plus « à envoyer »");
    expect(candidatureStore().get(id)?.precisions).toBe("");
    expect(coverTextStore().get(id, "letter")?.text).toContain("Ma lettre.");
  });

  it("supprimer la Candidature supprime ses textes et le PDF gardé", async () => {
    const id = withLetter();
    await move(id, "envoyee");
    const file = kept(id) ?? "";
    expect(existsSync(join(dir, file))).toBe(true);

    await expect(deleteCandidatureAction(id)).rejects.toThrow(/^redirect:/);

    expect(coverTextStore().get(id, "letter")).toBeUndefined();
    expect(existsSync(join(dir, file))).toBe(false);
  });
});
