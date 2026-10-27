import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireSession } from "@/admin/session";
import { createSessionToken, sessionCookie } from "@/admin/session-token";

// Hors d'une requête Next, on fournit les cookies de la requête et on observe la redirection.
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

describe("requireSession", () => {
  beforeEach(() => {
    cookieJar.clear();
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
  });

  it("renvoie vers la connexion une action appelée sans session", async () => {
    await expect(requireSession()).rejects.toThrow("redirect:/admin/connexion");
  });

  it("renvoie vers la connexion une session expirée", async () => {
    const lastMonth = Date.now() - 30 * 24 * 60 * 60 * 1000;
    cookieJar.set(
      sessionCookie,
      createSessionToken(lastMonth, "secret-de-test"),
    );

    await expect(requireSession()).rejects.toThrow("redirect:/admin/connexion");
  });

  it("laisse passer une session valide", async () => {
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );

    await expect(requireSession()).resolves.toBeUndefined();
  });
});
