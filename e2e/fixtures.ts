import { test as base } from "@playwright/test";

export { expect, type Locator, type Page } from "@playwright/test";

/**
 * Les tests qui ne portent pas sur l'Habillage tournent en Habillage API, comme si le
 * visiteur l'avait déjà choisi : l'écran de choix ne s'affiche pas.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      try {
        if (!localStorage.getItem("cv:habillage")) {
          localStorage.setItem("cv:habillage", "api");
        }
      } catch {
        // Page sans stockage (about:blank) : rien à préparer.
      }
    });
    await use(page);
  },
});
