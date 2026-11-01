import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

/** Drops a PDF as a CV importé, named: its page. */
async function drop(page: Page, name: string) {
  await page.goto("/admin/cv/nouveau");
  await page.getByRole("button", { name: "Un fichier" }).click();
  const form = page.getByRole("form", { name: "Fichier" });
  await form.getByLabel("Fichier PDF").setInputFiles({
    name: "cv.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n% un CV pour la table (e2e)\n%%EOF\n"),
  });
  await form.getByLabel("Nom du CV").fill(name);
  await form.getByRole("button", { name: "Déposer le CV" }).click();
  await expect(page).toHaveURL(/\/admin\/cv\/\d+$/);
  return new URL(page.url()).pathname;
}

test("the table of the CV: sorted by a heading, filtered, a row to its page full width", async ({
  page,
}) => {
  const name = `CV table ${Date.now().toString(36)}`;
  await logIn(page);
  const cv = await drop(page, name);

  await page.goto("/admin/cv");
  const table = page.getByRole("table", { name: "Les CV" });
  await expect(
    table.getByRole("columnheader", { name: /Créé le/ }),
  ).toHaveAttribute("aria-sort", "descending");
  await table
    .getByRole("columnheader", { name: /^CV/ })
    .getByRole("link")
    .click();
  await expect(page).toHaveURL(/sort=title&order=desc/);
  await table
    .getByRole("columnheader", { name: /^CV/ })
    .getByRole("link")
    .click();
  await expect(page).toHaveURL(/sort=title&order=asc/);

  await page
    .getByRole("navigation", { name: "Filtrer par badge" })
    .getByRole("link", { name: /^importé/ })
    .click();
  await expect(page).toHaveURL(/badge=import%C3%A9/);
  await expect(page).toHaveURL(/sort=title/);
  const row = table.getByRole("row").filter({ hasText: name });
  await expect(row).toContainText("figé");
  await expect(row).toContainText("importé");

  await page.getByRole("searchbox", { name: "Rechercher un CV" }).fill(name);
  await page.getByRole("button", { name: "Filtrer" }).click();
  await expect(table.getByRole("row")).toHaveCount(2);

  await table.getByRole("link", { name }).click();
  await expect(page).toHaveURL(new RegExp(`${cv}$`));
  // A page of its own: no list beside it, a way back.
  await expect(page.getByRole("table")).toHaveCount(0);
  await page.getByRole("link", { name: "CV", exact: true }).first().click();
  await expect(page).toHaveURL(/\/admin\/cv$/);
});

test("on a 320 px phone, the table of the CV shows a block a row, and fits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await drop(page, `CV 320 ${Date.now().toString(36)}`);

  await page.goto("/admin/cv");
  await expect(page.getByRole("table")).toBeHidden();
  await expect(
    page.getByRole("list", { name: "Les CV" }).getByRole("listitem").first(),
  ).toContainText("Origine");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, the table of the CV (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await drop(page, `CV axe ${colorScheme} ${Date.now().toString(36)}`);
    await page.goto("/admin/cv");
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
