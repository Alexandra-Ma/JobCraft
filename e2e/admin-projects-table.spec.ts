import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

// The tests database is shared: what a test changes, it puts back.

const table = (page: Page) => page.getByRole("table", { name: "Les Projets" });

test("the table of the Projects: in the order of the site, with its badges, a row to its page", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/projets");
  await expect(
    table(page).getByRole("columnheader", { name: /Ordre/ }),
  ).toHaveAttribute("aria-sort", "ascending");
  const first = table(page).getByRole("row").nth(1);
  await expect(first).toContainText("Ce site");
  await expect(first).toContainText("provisoire");
  await expect(
    table(page).getByRole("row").filter({ hasText: "Refonte du SaaS elloha" }),
  ).toContainText("phare");

  await first.getByRole("link", { name: "Ce site" }).click();
  await expect(page).toHaveURL(/\/admin\/projets\/ce-site$/);
  await expect(page.getByRole("table")).toHaveCount(0);
  await page
    .getByRole("main")
    .getByRole("link", { name: "Projets", exact: true })
    .click();
  await expect(page).toHaveURL(/\/admin\/projets$/);
});

test("the arrows of the column « Ordre » set the order of the site, and only show it whole", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/projets");
  await expect(
    table(page).getByRole("button", { name: "Monter « Ce site »" }),
  ).toBeDisabled();

  await table(page)
    .getByRole("button", { name: "Descendre « Ce site »" })
    .click();
  await expect(table(page).getByRole("row").nth(2)).toContainText("Ce site");

  // Sorted another way, or filtered: the rank only.
  await table(page)
    .getByRole("columnheader", { name: /Statut/ })
    .getByRole("link")
    .click();
  await expect(page).toHaveURL(/sort=status/);
  await expect(table(page).getByRole("button")).toHaveCount(0);
  await page.goto("/admin/projets?badge=phare");
  await expect(table(page).getByRole("row")).toHaveCount(2);
  await expect(table(page).getByRole("button")).toHaveCount(0);

  // Put back.
  await page.goto("/admin/projets");
  await table(page).getByRole("button", { name: "Monter « Ce site »" }).click();
  await expect(table(page).getByRole("row").nth(1)).toContainText("Ce site");
});

test("the table of the Projects is searched without accents nor case", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/projets");
  await page
    .getByRole("searchbox", { name: "Rechercher un Projet" })
    .fill("REFONTE saas");
  await page.getByRole("button", { name: "Filtrer" }).click();
  await expect(page).toHaveURL(/q=REFONTE/);
  await expect(table(page).getByRole("row")).toHaveCount(2);
});

test("on a 320 px phone, the table of the Projects shows a block a row, and fits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await page.goto("/admin/projets");
  await expect(page.getByRole("table")).toBeHidden();
  const first = page
    .getByRole("list", { name: "Les Projets" })
    .getByRole("listitem")
    .first();
  await expect(first).toContainText("Statut");
  await expect(
    first.getByRole("button", { name: "Descendre « Ce site »" }),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, the table of the Projects (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await page.goto("/admin/projets");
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
