import AxeBuilder from "@axe-core/playwright";
import { confirmDeletion, logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

// The tests database is shared: what a test saves, it puts back.

const table = (page: Page) =>
  page.getByRole("table", { name: "Les Compétences" });

/** Creates a Skill cited nowhere, in the first category: an orphan. */
async function createOrphan(page: Page, name: string) {
  await page.goto("/admin/competences/nouvelle");
  await page
    .getByRole("form", { name: "Compétence" })
    .getByRole("group", { name: "Libellé" })
    .getByLabel("Français")
    .fill(name);
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page).toHaveURL(/\/admin\/competences(\?|$)/);
}

test("the table of the Skills: in the order of the site, sorted by a heading, searched", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/competences");
  await expect(
    table(page).getByRole("columnheader", { name: /Catégorie/ }),
  ).toHaveAttribute("aria-sort", "ascending");
  // The order of the site: Frontend first, Next.js at its head.
  await expect(table(page).getByRole("row").nth(1)).toContainText("Next.js");
  await expect(table(page).getByRole("row").nth(1)).toContainText("Frontend");

  await table(page)
    .getByRole("columnheader", { name: /Utilisations/ })
    .getByRole("link")
    .click();
  await expect(page).toHaveURL(/sort=usages&order=desc/);

  await page
    .getByRole("searchbox", { name: "Rechercher une Compétence" })
    .fill("react");
  await page.getByRole("button", { name: "Filtrer" }).click();
  await expect(page).toHaveURL(/q=react/);
  await expect(page).toHaveURL(/sort=usages/);
  await expect(table(page).getByRole("row")).toHaveCount(3);

  // A row to its page, full width, with a way back.
  await table(page).getByRole("link", { name: "React Native" }).click();
  await expect(page).toHaveURL(/\/admin\/competences\/react-native$/);
  await expect(page.getByRole("table")).toHaveCount(0);
  await page
    .getByRole("main")
    .getByRole("link", { name: "Compétences", exact: true })
    .click();
  await expect(page).toHaveURL(/\/admin\/competences$/);
});

test("an orphan shows its badge, filters on it, and the home page links there", async ({
  page,
}) => {
  const name = `Orpheline table ${Date.now().toString(36)}`;
  await logIn(page);
  await createOrphan(page, name);

  const row = table(page).getByRole("row").filter({ hasText: name });
  await expect(row).toContainText("0");
  await expect(row).toContainText("orpheline");
  // Never for a language, even cited nowhere.
  await expect(
    table(page).getByRole("row").filter({ hasText: "Espagnol" }),
  ).not.toContainText("orpheline");

  await page.goto("/admin");
  await page
    .getByRole("link", { name: "Les rattacher ou les retirer →" })
    .click();
  await expect(page).toHaveURL(/\/admin\/competences\?badge=orpheline$/);
  await expect(
    page
      .getByRole("navigation", { name: "Filtrer par badge" })
      .getByRole("link", { name: /^orpheline/ }),
  ).toHaveAttribute("aria-current", "true");
  await expect(
    table(page).getByRole("row").filter({ hasText: name }),
  ).toBeVisible();
  await expect(
    table(page).getByRole("row").filter({ hasText: "Next.js" }),
  ).toHaveCount(0);

  // Put back.
  await table(page).getByRole("link", { name }).click();
  await confirmDeletion(page, "cette Compétence");
  await expect(page).toHaveURL(/\/admin\/competences(\?|$)/);
});

test("the order of the site is set on the page of the Category", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/competences/categories/frontend");
  const list = page.getByRole("list", { name: /^Ses Compétences/ });
  await expect(list.getByRole("listitem").first()).toContainText("Next.js");
  await expect(
    list.getByRole("button", { name: "Monter « Next.js »" }),
  ).toBeDisabled();

  await list.getByRole("button", { name: "Descendre « Next.js »" }).click();
  await expect(list.getByRole("listitem").nth(1)).toContainText("Next.js");
  await page.goto("/admin/competences");
  await expect(table(page).getByRole("row").nth(2)).toContainText("Next.js");

  // Put back.
  await page.goto("/admin/competences/categories/frontend");
  await list.getByRole("button", { name: "Monter « Next.js »" }).click();
  await expect(list.getByRole("listitem").first()).toContainText("Next.js");
});

test("on a 320 px phone, the table of the Skills shows a block a row, and fits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await page.goto("/admin/competences");
  await expect(page.getByRole("table")).toBeHidden();
  await expect(
    page
      .getByRole("list", { name: "Les Compétences" })
      .getByRole("listitem")
      .first(),
  ).toContainText("Utilisations");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, the table of the Skills (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await page.goto("/admin/competences");
    await expect(table(page)).toBeVisible();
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
