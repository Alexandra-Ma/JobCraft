import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

// The tests database is shared: what a test creates, it removes.

const state = (page: Page) =>
  page.getByRole("region", { name: "État du Corpus" });

test("the home page links each provisional Project", async ({ page }) => {
  await logIn(page);
  await expect(
    page.getByRole("heading", { level: 1, name: /^Bonjour / }),
  ).toBeVisible();
  const drafts = state(page).getByRole("list", {
    name: /^Projets provisoires/,
  });
  const link = drafts.getByRole("link", { name: "Ce site" });
  await expect(link).toBeVisible();

  await link.click();
  await expect(page).toHaveURL(/\/admin\/projets\/ce-site$/);
});

test("a Skill cited nowhere shows as an orphan, with a link to fix it", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/competences/nouvelle");
  const form = page.getByRole("form", { name: "Compétence" });
  await form
    .getByRole("group", { name: "Libellé" })
    .getByLabel("Français")
    .fill("Orpheline e2e");
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page).toHaveURL(/\/admin\/competences$/);

  await page
    .getByRole("navigation", { name: "Navigation du Backoffice" })
    .getByRole("link", { name: "Accueil" })
    .click();
  const orphans = state(page).getByRole("list", {
    name: /^Compétences orphelines/,
  });
  await orphans.getByRole("link", { name: "Orpheline e2e" }).click();
  await expect(page).toHaveURL(/\/admin\/competences\/orpheline-e2e$/);

  // Put back.
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Supprimer cette Compétence" })
    .click();
  await expect(page).toHaveURL(/\/admin\/competences$/);
});

test("on a 320 px phone, the cards stack and the home page holds the export", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await expect(state(page)).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Sauvegarde" })
      .getByRole("link", { name: "Exporter le Corpus (JSON)" }),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, home page with the Corpus state (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await expect(state(page)).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(results.violations).toEqual([]);
  });
}
