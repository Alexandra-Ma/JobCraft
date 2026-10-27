import type { Page } from "./fixtures";

// Le mot de passe du Backoffice des tests, dont le hash est dans `playwright.config.ts`.
export const adminPassword = "mot-de-passe-e2e";

export async function logIn(page: Page, attempt = adminPassword) {
  await page.goto("/admin/connexion");
  await page.getByLabel("Mot de passe").fill(attempt);
  await page.getByRole("button", { name: "Se connecter" }).click();
  // Avec le bon mot de passe, attendre la session avant de continuer.
  if (attempt === adminPassword) await page.waitForURL(/\/admin$/);
}
