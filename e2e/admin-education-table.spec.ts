import AxeBuilder from "@axe-core/playwright";
import { confirmDeletion, logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

// The tests database is shared: what a test saves, it puts back.

const table = (page: Page) => page.getByRole("table", { name: "La Formation" });

test("the table of the Education: the latest first, sorted by a heading, searched, a row to its page", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/formation");
  await expect(
    table(page).getByRole("columnheader", { name: /Année/ }),
  ).toHaveAttribute("aria-sort", "descending");
  await expect(table(page).getByRole("row").nth(1)).toContainText("L'IDEM");
  await expect(table(page).getByRole("row").nth(1)).toContainText("2022");

  await table(page)
    .getByRole("columnheader", { name: /École/ })
    .getByRole("link")
    .click();
  await expect(page).toHaveURL(/sort=school&order=desc/);
  await expect(table(page).getByRole("row").nth(1)).toContainText(
    "Université Toulouse Capitole",
  );

  // Without accents nor case, on the school too.
  await page
    .getByRole("searchbox", { name: "Rechercher une Formation" })
    .fill("idem");
  await page.getByRole("button", { name: "Filtrer" }).click();
  await expect(page).toHaveURL(/q=idem/);
  await expect(page).toHaveURL(/sort=school/);
  await expect(table(page).getByRole("row")).toHaveCount(2);

  // A row to its page, full width, with a way back.
  await table(page)
    .getByRole("link", {
      name: "Titre professionnel Développeur web et mobile",
    })
    .click();
  await expect(page).toHaveURL(
    /\/admin\/formation\/titre-pro-developpeur-web$/,
  );
  await expect(page.getByRole("table")).toHaveCount(0);
  await page
    .getByRole("main")
    .getByRole("link", { name: "Formation", exact: true })
    .click();
  await expect(page).toHaveURL(/\/admin\/formation$/);
});

test("a new Education: told on the table, with its badge, which filters", async ({
  page,
}) => {
  const title = `Formation table ${Date.now().toString(36)}`;
  await logIn(page);
  await page.goto("/admin/formation");
  await page.getByRole("link", { name: "Ajouter une Formation" }).click();
  await expect(page).toHaveURL(/\/admin\/formation\/nouvelle$/);
  await expect(page.getByRole("table")).toHaveCount(0);
  const form = page.getByRole("form", { name: "Formation" });
  await form
    .getByRole("group", { name: "Diplôme" })
    .getByLabel("Français")
    .fill(title);
  await form.getByLabel("École", { exact: true }).fill("École e2e");
  await form.getByLabel("Lieu", { exact: true }).fill("Toulouse");
  await form.getByLabel("Année", { exact: true }).fill("2020");
  await form.getByLabel("Visibilité").selectOption("prive");
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(page).toHaveURL(/\/admin\/formation\?/);
  await expect(page.getByRole("status")).toContainText(title);
  const row = table(page).getByRole("row").filter({ hasText: title });
  await expect(row).toContainText("privé");

  await page
    .getByRole("navigation", { name: "Filtrer par badge" })
    .getByRole("link", { name: /^privé/ })
    .click();
  await expect(page).toHaveURL(/badge=priv/);
  await expect(row).toBeVisible();
  await expect(
    table(page).getByRole("row").filter({ hasText: "L'IDEM" }),
  ).toHaveCount(0);

  // Put back.
  await row.getByRole("link", { name: title }).click();
  await confirmDeletion(page, "cette Formation");
  await expect(page).toHaveURL(/\/admin\/formation(\?|$)/);
});

test("on a 320 px phone, the table of the Education shows a block a row, and fits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await page.goto("/admin/formation");
  await expect(page.getByRole("table")).toBeHidden();
  await expect(
    page
      .getByRole("list", { name: "La Formation" })
      .getByRole("listitem")
      .first(),
  ).toContainText("École");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, the table of the Education (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await page.goto("/admin/formation");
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
