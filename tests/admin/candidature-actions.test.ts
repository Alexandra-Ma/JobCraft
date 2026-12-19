import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCandidatureAction } from "@/admin/candidature-actions";
import { deleteCvAction } from "@/admin/cv-actions";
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
  text: "Développeuse React chez Initech. React.",
  extraction: "pasted",
  title: "Développeuse React",
  company: "Initech",
  keywords: ["React"],
};

/** An Annonce and a draft CV written for it by the demo provider. */
const annonceWithDraft = async () => {
  const annonceId = annonceStore().insert(annonce);
  const cvId = await generateCv(
    corpusStore().readComplete(),
    { kind: "annonce", annonce },
    demoProvider,
    cvStore(),
  );
  corpusStore()
    .connection()
    .prepare("UPDATE cvs SET annonce_id = ? WHERE id = ?")
    .run(annonceId, cvId);
  return { annonceId, cvId };
};

/** Creates the Candidature; the address it opens, or what it says back. */
const create = async (annonceId: number, fields: Record<string, string>) => {
  try {
    return await createCandidatureAction(annonceId, { count: 0 }, form(fields));
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("redirect:")) {
      return error.message.slice("redirect:".length);
    }
    throw error;
  }
};

const idIn = (address: unknown) =>
  typeof address === "string"
    ? Number(/^\/admin\/candidatures\/(\d+)\?/.exec(address)?.[1])
    : Number.NaN;

describe("« Retenir » sans quitter l'Annonce", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  });

  it("crée la Candidature et le dit, sans ouvrir sa page", async () => {
    const annonceId = annonceStore().insert(annonce);

    const kept = await create(annonceId, {
      cv: "",
      status: "a-envoyer",
      sentAt: "",
      next: "stay",
    });

    expect(kept).toEqual({
      count: 1,
      done: "Candidature créée\u00a0: «\u00a0Développeuse React · Initech\u00a0».",
    });
    expect(annonceStore().get(annonceId)?.status).toBe("retenue");
    expect(candidatureStore().forAnnonce(annonceId)?.status).toBe("a-envoyer");
  });

  it("« Retenir et ouvrir » ouvre la Candidature, comme sans bouton nommé", async () => {
    for (const next of ["open", undefined]) {
      const annonceId = annonceStore().insert(annonce);
      const opened = await create(annonceId, {
        cv: "",
        status: "a-envoyer",
        sentAt: "",
        ...(next ? { next } : {}),
      });
      expect(idIn(opened)).toBe(candidatureStore().forAnnonce(annonceId)?.id);
    }
  });
});

describe("créer la Candidature d'une Annonce", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    vi.stubEnv("CVS_DIR", mkdtempSync(join(tmpdir(), "cvs-")));
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  });

  it("envoyée avec un brouillon : le CV est figé d'abord, puis la fiche s'ouvre", async () => {
    const { annonceId, cvId } = await annonceWithDraft();

    const address = await create(annonceId, {
      cv: String(cvId),
      status: "envoyee",
      sentAt: "2026-10-29",
    });

    expect(address).toMatch(
      /^\/admin\/candidatures\/\d+\?cree=D%C3%A9veloppeuse%20React%20%C2%B7%20Initech$/,
    );
    expect(cvStore().get(cvId)?.status).toBe("frozen");
    expect(candidatureStore().get(idIn(address))).toMatchObject({
      status: "envoyee",
      sentAt: "2026-10-29",
      cv: { id: cvId, frozen: true },
    });
  });

  it("à envoyer, garde le brouillon modifiable", async () => {
    const { annonceId, cvId } = await annonceWithDraft();

    const address = await create(annonceId, {
      cv: String(cvId),
      status: "a-envoyer",
      sentAt: "",
    });

    expect(candidatureStore().get(idIn(address))?.status).toBe("a-envoyer");
    expect(cvStore().get(cvId)?.status).toBe("draft");
  });

  it("refuse une date d'envoi invalide, à côté du champ", async () => {
    const { annonceId } = await annonceWithDraft();

    expect(
      await create(annonceId, { cv: "", status: "envoyee", sentAt: "hier" }),
    ).toMatchObject({ errors: { sentAt: "Une date au format jj/mm/aaaa." } });
  });

  it("refuse une seconde Candidature pour la même Annonce", async () => {
    const { annonceId } = await annonceWithDraft();
    await create(annonceId, { cv: "", status: "a-envoyer", sentAt: "" });

    expect(
      await create(annonceId, { cv: "", status: "a-envoyer", sentAt: "" }),
    ).toMatchObject({ error: "Cette Annonce a déjà sa Candidature." });
  });

  it("le CV d'une Candidature ne se supprime plus : le refus dit laquelle", async () => {
    const { annonceId, cvId } = await annonceWithDraft();
    const address = await create(annonceId, {
      cv: String(cvId),
      status: "a-envoyer",
      sentAt: "",
    });

    expect(await deleteCvAction(cvId)).toEqual({
      usages: [
        {
          label: "Candidature : Développeuse React · Initech",
          href: `/admin/candidatures/${idIn(address)}`,
        },
      ],
    });
    expect(cvStore().get(cvId)).toBeDefined();
  });
});
