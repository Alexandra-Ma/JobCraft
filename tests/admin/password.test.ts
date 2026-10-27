import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/admin/password";

describe("mot de passe du Backoffice", () => {
  it("vérifie le bon mot de passe et refuse les autres", async () => {
    const hash = await hashPassword("correct horse battery staple");

    expect(await verifyPassword("correct horse battery staple", hash)).toBe(
      true,
    );
    expect(await verifyPassword("correct horse battery stapler", hash)).toBe(
      false,
    );
  });

  it("produit un hash sans `$`, que les fichiers .env interpréteraient", async () => {
    const hash = await hashPassword("correct horse battery staple");

    expect(hash).toMatch(/^scrypt:/);
    expect(hash).not.toContain("$");
  });

  it("ne valide rien avec un hash mal formé", async () => {
    expect(await verifyPassword("", "")).toBe(false);
    expect(await verifyPassword("x", "bcrypt:abc")).toBe(false);
  });
});
