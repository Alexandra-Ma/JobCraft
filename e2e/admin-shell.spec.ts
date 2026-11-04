import AxeBuilder from "@axe-core/playwright";
import { logIn, openSection } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const nav = (page: Page) =>
  page.getByRole("navigation", { name: "Navigation du Backoffice" });

const axe = (page: Page) =>
  new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

test("the sidebar lists the Corpus sections and marks the current one", async ({
  page,
}) => {
  await logIn(page);

  await expect(
    nav(page).getByRole("link", { name: "Accueil" }),
  ).toHaveAttribute("aria-current", "page");
  await openSection(page, "Expériences");
  await expect(page).toHaveURL(/\/admin\/experiences$/);
  const experiences = nav(page).getByRole("link", { name: /^Expériences/ });
  await expect(experiences).toHaveAttribute("aria-current", "page");
  // The count shown is the number of Experiences in the table, its heading row aside.
  const listed =
    (await page
      .getByRole("table", { name: "Les Expériences" })
      .getByRole("row")
      .count()) - 1;
  await expect(experiences).toHaveAccessibleName(`Expériences ${listed}`);
});

test("the collapsed sidebar keeps its link names and stays collapsed", async ({
  page,
}) => {
  await logIn(page);

  await page.getByRole("button", { name: "Replier la navigation" }).click();
  await page.reload();

  await expect(
    page.getByRole("button", { name: "Déplier la navigation" }),
  ).toBeVisible();
  await openSection(page, "Projets");
  await expect(page).toHaveURL(/\/admin\/projets$/);
  await page.getByRole("button", { name: "Déplier la navigation" }).click();
});

test("on a 320 px phone, the tab bar leads to the Corpus sections", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);

  await expect(
    page.getByRole("button", { name: "Replier la navigation" }),
  ).toBeHidden();
  await nav(page).getByRole("link", { name: "Corpus" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Le Corpus" }),
  ).toBeVisible();
  await page
    .getByRole("main")
    .getByRole("link", { name: /^Formation/ })
    .click();
  await expect(page).toHaveURL(/\/admin\/formation$/);
  await expect(nav(page).getByRole("link", { name: "Corpus" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, Backoffice home (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );

    expect((await axe(page)).violations).toEqual([]);
  });

  test(`axe, Corpus tab at 320 px (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 320, height: 640 });
    await logIn(page);
    await page.goto("/admin/corpus");
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );

    expect((await axe(page)).violations).toEqual([]);
  });
}
