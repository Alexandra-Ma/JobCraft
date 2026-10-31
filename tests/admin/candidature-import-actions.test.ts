import { beforeEach, describe, expect, it, vi } from "vitest";
import { importCandidaturesAction } from "@/admin/candidature-import-actions";
import { createSessionToken, sessionCookie } from "@/admin/session-token";
import { csvTemplate, maxCsvBytes } from "@/corpus/candidature-import";
import { candidatureStore } from "@/corpus/candidature-store";

// Outside a Next request: the request's cookies, the redirect and the cache are faked.
const cookieJar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined,
  }),
}));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("next/cache", () => ({ refresh: () => undefined }));

const file = (text: string) => {
  const data = new FormData();
  data.set("intent", "preview");
  data.set("file", new File([text], "candidatures.csv", { type: "text/csv" }));
  return data;
};

describe("importer un CSV de Candidatures", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  });

  it("refuse l'absence de fichier, et un fichier trop lourd", async () => {
    expect(
      await importCandidaturesAction({ count: 0 }, new FormData()),
    ).toMatchObject({ error: "Choisissez un fichier CSV." });
    expect(
      await importCandidaturesAction(
        { count: 0 },
        file("x".repeat(maxCsvBytes + 1)),
      ),
    ).toMatchObject({ error: "Fichier trop lourd : 512 Ko au maximum." });
  });

  it("montre l'aperçu sans rien écrire, puis importe et ouvre la Liste", async () => {
    const text = `${csvTemplate()}Spontanée;Pied Piper;Dev;;;;2026-10-01;envoyée;;\r\n`;
    const count = candidatureStore().list().length;

    const previewed = await importCandidaturesAction({ count: 0 }, file(text));

    expect(previewed.preview?.rows).toHaveLength(1);
    expect(previewed.csv).toBe(text);
    expect(candidatureStore().list()).toHaveLength(count);

    const confirm = new FormData();
    confirm.set("intent", "import");
    confirm.set("csv", previewed.csv ?? "");
    await expect(importCandidaturesAction(previewed, confirm)).rejects.toThrow(
      "redirect:/admin/candidatures?cree=1%C2%A0Candidature%20import%C3%A9e",
    );
    expect(candidatureStore().list()).toHaveLength(count + 1);
  });
});
