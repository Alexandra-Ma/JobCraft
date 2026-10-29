import AxeBuilder from "@axe-core/playwright";
import { logIn, openSection } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const list = (page: Page) => page.getByRole("region", { name: "Expériences" });
// Named cards, not positions: another test adds and removes an Experience dated 2031,
// which shows first in the list for a moment.
const card = (page: Page, employer: string) =>
  list(page)
    .getByRole("listitem")
    .getByRole("link")
    .filter({ hasText: employer });

test("on a large screen, the list stays next to the element being edited", async ({
  page,
}) => {
  await logIn(page);
  await openSection(page, "Expériences");
  await expect(
    page.getByRole("heading", { level: 1, name: "Expériences" }),
  ).toBeVisible();
  await expect(page.getByText("Choisissez une Expérience")).toBeVisible();

  const first = card(page, "elloha");
  const second = card(page, "Agence du Soleil");
  await first.click();

  await expect(first).toHaveAttribute("aria-current", "page");
  // The card shows the employer, then the job title the page is named after.
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).not.toContainText("Expériences");
  await expect(first).toContainText((await title.textContent()) ?? "");
  await expect(
    page.getByRole("heading", { level: 2, name: "Expériences" }),
  ).toBeVisible();
  // The back link only serves on small screens.
  await expect(
    page.getByRole("link", { name: "Expériences", exact: true }),
  ).toBeHidden();

  await second.click();
  await expect(second).toHaveAttribute("aria-current", "page");
  await expect(first).not.toHaveAttribute("aria-current", "page");
});

test("on a 320 px phone, the list, then the element alone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await page.goto("/admin/experiences");
  await expect(page.getByText("Choisissez une Expérience")).toBeHidden();

  await card(page, "elloha").click();
  await expect(list(page)).toBeHidden();
  await page.getByRole("link", { name: "Expériences", exact: true }).click();

  await expect(page).toHaveURL(/\/admin\/experiences$/);
  await expect(list(page)).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the Experiences list filters by text and by badge", async ({ page }) => {
  await logIn(page);
  await page.goto("/admin/experiences");
  const cards = list(page).getByRole("listitem");
  await expect(cards.first()).toBeVisible();
  const total = await cards.count();

  const tag = page
    .getByRole("group", { name: "Filtrer par badge" })
    .getByRole("button", { name: /^Immobilier/ });
  await expect(tag).toHaveCSS("cursor", "pointer");
  await tag.click();
  await expect(tag).toHaveAttribute("aria-pressed", "true");
  await expect(cards).not.toHaveCount(total);
  for (const card of await cards.all()) {
    await expect(card).toContainText("Immobilier");
  }

  // Accents and case do not matter; each word must appear on the card.
  const search = page.getByRole("searchbox", { name: "Filtrer : Expériences" });
  await search.fill("COPROPRIETE");
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText("copropriété");

  await search.fill("introuvable");
  await expect(page.getByText("Aucun résultat.")).toBeVisible();

  await search.fill("");
  await page.getByRole("button", { name: /^Tout/ }).click();
  await expect(cards).toHaveCount(total);
});

test("the Projects list shows the provisional and featured badges", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/projets");
  const projects = page.getByRole("region", { name: "Projets" });

  await expect(
    projects.getByText("provisoire", { exact: true }).first(),
  ).toBeVisible();
  await expect(projects.getByText("phare", { exact: true })).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, Experience next to its list (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await page.goto("/admin/experiences");
    await card(page, "elloha").click();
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
