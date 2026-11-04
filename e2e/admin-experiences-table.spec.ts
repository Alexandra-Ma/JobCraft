import AxeBuilder from "@axe-core/playwright";
import { logIn, openSection } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const table = (page: Page) =>
  page.getByRole("table", { name: "Les Expériences" });

test("the table of the Experiences: the latest first, sorted by a heading, a row to its page", async ({
  page,
}) => {
  await logIn(page);
  await openSection(page, "Expériences");
  await expect(
    page.getByRole("heading", { level: 1, name: /^Expériences \d+$/ }),
  ).toBeVisible();
  await expect(
    table(page).getByRole("columnheader", { name: /Période/ }),
  ).toHaveAttribute("aria-sort", "descending");
  // Another test adds an Experience dated 2031 for a moment: elloha by its name.
  const elloha = table(page).getByRole("row").filter({ hasText: "elloha" });
  await expect(elloha).toContainText("2025-03 → en cours");
  await expect(elloha).toContainText("Tech");

  await table(page)
    .getByRole("columnheader", { name: /Employeur/ })
    .getByRole("link")
    .click();
  await expect(page).toHaveURL(/sort=employer&order=desc/);

  // A row to its page, full page, with a way back.
  await elloha.getByRole("link", { name: "elloha" }).click();
  await expect(page).toHaveURL(/\/admin\/experiences\/elloha$/);
  await expect(page.getByRole("table")).toHaveCount(0);
  await page
    .getByRole("main")
    .getByRole("link", { name: "Expériences", exact: true })
    .click();
  await expect(page).toHaveURL(/\/admin\/experiences$/);
});

test("the table of the Experiences filters by text and by domain", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/experiences");
  const rows = table(page).getByRole("row");
  await expect(rows.nth(1)).toBeVisible();
  const total = await rows.count();

  await page
    .getByRole("navigation", { name: "Filtrer par badge" })
    .getByRole("link", { name: /^Immobilier/ })
    .click();
  await expect(page).toHaveURL(/badge=Immobilier/);
  await expect(rows).not.toHaveCount(total);
  for (const row of (await rows.all()).slice(1)) {
    await expect(row).toContainText("Immobilier");
  }

  // Accents and case do not matter, on the job title too.
  await page.goto("/admin/experiences");
  await page
    .getByRole("searchbox", { name: "Rechercher une Expérience" })
    .fill("AGENCE soleil");
  await page.getByRole("button", { name: "Filtrer" }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(1)).toContainText("Agence du Soleil");
});

test("on a 320 px phone, the table of the Experiences shows a block a row, and fits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await page.goto("/admin/experiences");
  await expect(page.getByRole("table")).toBeHidden();
  await expect(
    page
      .getByRole("list", { name: "Les Expériences" })
      .getByRole("listitem")
      .first(),
  ).toContainText("Période");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, the table of the Experiences, then one (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await page.goto("/admin/experiences");
    await expect(table(page)).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );
    const axe = () =>
      new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
    expect((await axe()).violations).toEqual([]);

    await page.goto("/admin/experiences/elloha");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect((await axe()).violations).toEqual([]);
  });
}
