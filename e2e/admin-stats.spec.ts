import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const band = (page: Page) => page.getByRole("region", { name: "Statistiques" });
const periods = (page: Page) =>
  page.getByRole("navigation", { name: "Période des statistiques" });

test("the Kanban's band: this week first, then the month, kept in the address with the type", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/candidatures/kanban?badge=Transmission");

  await expect(
    periods(page).getByRole("link", { name: "Cette semaine" }),
  ).toHaveAttribute("aria-current", "true");
  for (const label of [
    "Envoyées",
    "Relances",
    "Entretiens",
    "Refus",
    "Offres",
    "Taux d'entretien",
  ]) {
    await expect(band(page).getByText(label, { exact: true })).toBeVisible();
  }

  await periods(page).getByRole("link", { name: "Ce mois-ci" }).click();
  await expect(page).toHaveURL(/period=month/);
  await expect(page).toHaveURL(/badge=Transmission/);
  await expect(
    periods(page).getByRole("link", { name: "Ce mois-ci" }),
  ).toHaveAttribute("aria-current", "true");

  // The period goes along to the Liste.
  await page.getByRole("link", { name: "Voir la Liste" }).click();
  await expect(page).toHaveURL(/\/admin\/candidatures\?.*period=month/);
  await expect(
    periods(page).getByRole("link", { name: "Ce mois-ci" }),
  ).toHaveAttribute("aria-current", "true");
});

test("the home page shows the figures of the week", async ({ page }) => {
  await logIn(page);

  const week = page.getByRole("region", { name: "Cette semaine" });
  await expect(week.getByText("Envoyées", { exact: true })).toBeVisible();
  await expect(
    week.getByRole("link", { name: "Candidatures" }),
  ).toHaveAttribute("href", "/admin/candidatures/kanban");
});

test("on a 320 px phone, the band of the Liste and of the Kanban fits the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  for (const path of ["/admin/candidatures", "/admin/candidatures/kanban"]) {
    await page.goto(path);
    await expect(band(page)).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, the band of the Kanban (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await page.goto("/admin/candidatures/kanban");
    await expect(band(page)).toBeVisible();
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
