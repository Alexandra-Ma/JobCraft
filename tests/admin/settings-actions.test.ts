import { beforeEach, describe, expect, it, vi } from "vitest";
import { initialFormState } from "@/admin/form";
import { createSessionToken, sessionCookie } from "@/admin/session-token";
import { saveSettingsAction } from "@/admin/settings-actions";
import { settingsStore } from "@/corpus/settings-store";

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

const save = (relanceThreshold: string) => {
  const data = new FormData();
  data.set("relanceThreshold", relanceThreshold);
  return saveSettingsAction(initialFormState, data);
};

describe("enregistrer les Réglages", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  });

  it("enregistre le seuil de relance", async () => {
    expect(await save("12")).toMatchObject({
      saved: true,
      values: { relanceThreshold: "12" },
    });
    expect(settingsStore().read().relanceThreshold).toBe(12);
  });

  it("refuse un seuil hors de 1 à 60 jours, à côté du champ, sans rien changer", async () => {
    await save("9");

    expect(await save("0")).toMatchObject({
      errors: { relanceThreshold: "Au moins 1 jour." },
    });
    expect(await save("90")).toMatchObject({
      errors: { relanceThreshold: "Au plus 60 jours." },
    });
    expect((await save("sept")).errors?.relanceThreshold).toBeDefined();
    expect(settingsStore().read().relanceThreshold).toBe(9);
  });
});
