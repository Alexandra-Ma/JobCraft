import AxeBuilder from "@axe-core/playwright";
import { logIn, openSection } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const list = (page: Page) => page.getByRole("region", { name: "Expériences" });

test("on a large screen, the list stays next to the element being edited", async ({
  page,
}) => {
  await logIn(page);
  await openSection(page, "Expériences");
  await expect(
    page.getByRole("heading", { level: 1, name: "Expériences" }),
  ).toBeVisible();
  await expect(page.getByText("Choisissez une Expérience")).toBeVisible();

  const links = list(page).getByRole("listitem").getByRole("link");
  const first = links.nth(0);
  const second = links.nth(1);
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

  await list(page).getByRole("listitem").getByRole("link").first().click();
  await expect(list(page)).toBeHidden();
  await page.getByRole("link", { name: "Expériences", exact: true }).click();

  await expect(page).toHaveURL(/\/admin\/experiences$/);
  await expect(list(page)).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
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
    await list(page).getByRole("listitem").getByRole("link").first().click();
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
