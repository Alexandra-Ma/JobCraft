import AxeBuilder from "@axe-core/playwright";
import { confirmDeletion, logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

// The tests database is shared: what a test creates, it removes.

const nav = (page: Page) =>
  page.getByRole("navigation", { name: "Navigation du Backoffice" });
const categories = async (page: Page) =>
  (
    (await (await page.request.get("/api/v1/skill-categories")).json()) as {
      data: { id: string }[];
    }
  ).data.map((category) => category.id);

test("under Compétences, Liste and Catégories, each with its count", async ({
  page,
}) => {
  await logIn(page);
  const list = nav(page).getByRole("link", { name: /^Liste \d+/ });
  const categoriesLink = nav(page).getByRole("link", {
    name: /^Catégories \d+/,
  });
  await expect(list).toBeVisible();
  await expect(categoriesLink).toBeVisible();

  await categoriesLink.click();
  await expect(page).toHaveURL(/\/admin\/competences\/categories$/);
  await expect(categoriesLink).toHaveAttribute("aria-current", "page");
  await expect(list).not.toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { level: 1, name: /^Catégories/ }),
  ).toBeVisible();

  await list.click();
  await expect(page).toHaveURL(/\/admin\/competences$/);
  await expect(list).toHaveAttribute("aria-current", "page");
});

test("collapsed to a rail, the Compétences icon leads to the list", async ({
  page,
}) => {
  await logIn(page);
  await page.getByRole("button", { name: "Replier la navigation" }).click();
  // The Compétences' Liste is gone; the Liste des Candidatures stays an entry.
  await expect(
    nav(page).getByRole("link", { name: /^Liste( \d+)?$/ }),
  ).toHaveCount(0);

  await nav(page)
    .getByRole("link", { name: /^Compétences/ })
    .click();
  await expect(page).toHaveURL(/\/admin\/competences$/);
});

test("on a 320 px phone, the Corpus page leads to the categories", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await nav(page).getByRole("link", { name: "Corpus" }).click();
  // The home page holds the same link: wait for the Corpus page itself.
  await expect(
    page.getByRole("heading", { level: 1, name: "Le Corpus" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /^Catégories de Compétences/ }).click();
  await expect(page).toHaveURL(/\/admin\/competences\/categories$/);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the table of the categories: in the order of the site, filtered by nature, a row to its page", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/competences/categories");
  const table = page.getByRole("table", { name: "Les Catégories" });
  await expect(
    table.getByRole("columnheader", { name: /Ordre/ }),
  ).toHaveAttribute("aria-sort", "ascending");
  const frontend = table.getByRole("row").nth(1);
  await expect(frontend).toContainText("Frontend");
  await expect(frontend).toContainText("Savoir-faire");
  await expect(
    table.getByRole("button", { name: "Monter « Frontend »" }),
  ).toBeDisabled();

  await page
    .getByRole("navigation", { name: "Filtrer par badge" })
    .getByRole("link", { name: /^Langues/ })
    .click();
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table.getByRole("button")).toHaveCount(0);
  await table.getByRole("link", { name: "Langues" }).click();
  await expect(page).toHaveURL(/\/admin\/competences\/categories\/[a-z-]+$/);
  await expect(page.getByRole("table")).toHaveCount(0);
  await page
    .getByRole("main")
    .getByRole("link", { name: "Catégories", exact: true })
    .click();
  await expect(page).toHaveURL(/\/admin\/competences\/categories$/);
});

test("on a 320 px phone, the table of the categories shows a block a row, and fits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await page.goto("/admin/competences/categories");
  await expect(page.getByRole("table")).toBeHidden();
  await expect(
    page
      .getByRole("list", { name: "Les Catégories" })
      .getByRole("listitem")
      .first(),
  ).toContainText("Nature");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("create a category, put a Skill in it, reorder it, and delete it once empty", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/competences/categories/nouvelle");
  const categoryForm = page.getByRole("form", {
    name: "Catégorie de Compétences",
  });
  await categoryForm
    .getByRole("group", { name: "Libellé" })
    .getByLabel("Français")
    .fill("Design e2e");
  await expect(categoryForm.getByLabel("Identifiant")).toHaveValue(
    "design-e2e",
  );
  await categoryForm.getByLabel("Symbole (facultatif)").fill("◆");
  await categoryForm
    .getByLabel("Nature")
    .selectOption({ label: "Savoir-faire" });
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page).toHaveURL(/\/admin\/competences\/categories$/);

  // A Skill in the new category.
  await page.goto("/admin/competences/nouvelle");
  const skillForm = page.getByRole("form", { name: "Compétence" });
  await skillForm
    .getByRole("group", { name: "Libellé" })
    .getByLabel("Français")
    .fill("Figma e2e");
  await skillForm.getByLabel("Catégorie").selectOption({ label: "Design e2e" });
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page).toHaveURL(/\/admin\/competences$/);
  const skill = await (
    await page.request.get("/api/v1/skills/figma-e2e")
  ).json();
  expect(skill.category).toBe("design-e2e");
  // Last of the site's categories, now that it has a public Skill.
  expect((await categories(page)).at(-1)).toBe("design-e2e");

  // On the site, its own group, with its label and symbol.
  await page.goto("/?route=/skills&rendu=humain");
  const group = page.getByRole("region", { name: "Design e2e" });
  await expect(group).toBeVisible();
  await expect(group).toContainText("◆");
  await expect(group.getByRole("button", { name: /Figma e2e/ })).toBeVisible();

  // Moved up one place.
  await page.goto("/admin/competences/categories");
  await page.getByRole("button", { name: "Monter « Design e2e »" }).click();
  await expect
    .poll(async () => (await categories(page)).at(-2))
    .toBe("design-e2e");

  // Not deleted while it holds a Skill: the Skill is linked.
  await page.goto("/admin/competences/categories/design-e2e");
  // Known from the start: no confirmation, the usages straight away.
  await page.getByRole("button", { name: "Supprimer cette Catégorie" }).click();
  await expect(
    page.getByRole("dialog", { name: "Suppression impossible" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Compétence « Figma e2e »" }).click();
  await expect(page).toHaveURL(/\/admin\/competences\/figma-e2e$/);

  // Put back: the Skill, then the category.
  await confirmDeletion(page, "cette Compétence");
  await expect(page).toHaveURL(/\/admin\/competences$/);
  await page.goto("/admin/competences/categories/design-e2e");
  await confirmDeletion(page, "cette Catégorie");
  await expect(page).toHaveURL(/\/admin\/competences\/categories$/);
  expect(await categories(page)).not.toContain("design-e2e");
});

test("the level shows for a language category only", async ({ page }) => {
  await logIn(page);
  await page.goto("/admin/competences/english");
  const form = page.getByRole("form", { name: "Compétence" });
  const level = form.getByLabel("Niveau (facultatif)");
  await expect(level).toBeVisible();

  await form.getByLabel("Catégorie").selectOption({ label: "Frontend" });
  await expect(level).toBeHidden();
  await form.getByLabel("Catégorie").selectOption({ label: "Langues" });
  await expect(level).toBeVisible();
  await expect(level).not.toHaveValue("");
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, the table of the categories, then one (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await page.goto("/admin/competences/categories");
    await expect(
      page.getByRole("table", { name: "Les Catégories" }),
    ).toBeVisible();
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.goto("/admin/competences/categories/frontend");
    await expect(
      page.getByRole("form", { name: "Catégorie de Compétences" }),
    ).toBeVisible();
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
