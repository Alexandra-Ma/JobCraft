import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

// The tests database is shared: what a test saves, it puts back.

const form = (page: Page) => page.getByRole("form", { name: "Expérience" });
const skills = (page: Page) =>
  form(page).getByRole("group", { name: "Compétences mises en œuvre" });
const search = (page: Page) =>
  skills(page).getByRole("combobox", { name: "Ajouter une Compétence" });

async function openElloha(page: Page) {
  await logIn(page);
  await page.goto("/admin/experiences/elloha");
  await expect(search(page)).toBeVisible();
}

test("linked Skills are grouped by category, in the order of the site", async ({
  page,
}) => {
  await openElloha(page);
  const titles = await skills(page)
    .getByRole("list", { name: /^Compétences liées/ })
    .evaluateAll((lists) =>
      lists.map((list) => list.getAttribute("aria-label")),
    );
  expect(titles[0]).toBe("Compétences liées : Frontend");
  await expect(
    skills(page)
      .getByRole("list", { name: "Compétences liées : Frontend" })
      .getByRole("button", { name: "Retirer React", exact: true }),
  ).toBeVisible();
});

test("on focus, every Skill not linked yet, by category, narrowed as one types", async ({
  page,
}) => {
  await openElloha(page);
  await search(page).focus();
  const list = skills(page).getByRole("listbox");
  await expect(list).toBeVisible();

  const frontend = list.getByRole("group", { name: "Frontend" });
  await expect(
    frontend.getByRole("option", { name: "React Native" }),
  ).toBeVisible();
  // Already linked: not offered again.
  await expect(
    list.getByRole("option", { name: "React", exact: true }),
  ).toHaveCount(0);
  await expect(list.getByRole("group", { name: "Outillage" })).toBeVisible();
  const all = await list.getByRole("option").count();

  await search(page).fill("doc");
  await expect(list.getByRole("option")).not.toHaveCount(all);
  await expect(list.getByRole("option", { name: "Docker" })).toBeVisible();

  // The arrows reach the last options, which scroll into sight.
  await search(page).fill("");
  await page.keyboard.press("ArrowUp");
  await expect(list.getByRole("option").last()).toBeInViewport();
});

test("link and remove a Skill with the keyboard", async ({ page }) => {
  await openElloha(page);
  await search(page).fill("dock");
  await expect(search(page)).toHaveAttribute("aria-expanded", "true");
  const option = skills(page).getByRole("option", { name: /Docker/ });
  await expect(option).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");

  const remove = skills(page).getByRole("button", { name: "Retirer Docker" });
  await expect(remove).toBeVisible();
  await expect(search(page)).toHaveValue("");
  await expect(search(page)).toBeFocused();
  // Closed after the choice, so the list does not cover the form.
  await expect(search(page)).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByText("1 modification non enregistrée")).toBeVisible();

  await remove.click();
  await expect(remove).toBeHidden();
  await expect(page.locator("form").getByText(/non enregistrée/)).toBeHidden();
});

test("an unknown name creates the Skill on save, with its category", async ({
  page,
}) => {
  await openElloha(page);
  await search(page).fill("Zustand e2e");
  await expect(
    skills(page).getByRole("option", {
      name: "Créer la Compétence « Zustand e2e »",
    }),
  ).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");

  const category = skills(page).getByLabel("Catégorie");
  await expect(category).toBeFocused();
  await category.selectOption({ label: "Outillage" });
  await skills(page)
    .getByRole("button", { name: "Ajouter « Zustand e2e »" })
    .click();
  const tag = skills(page)
    .getByRole("listitem")
    .filter({ hasText: "Zustand e2e" });
  await expect(tag).toContainText("à créer");
  // Not created before the save.
  expect((await page.request.get("/api/v1/skills/zustand-e2e")).status()).toBe(
    404,
  );

  await page.keyboard.press("ControlOrMeta+s");
  await expect(form(page).getByRole("status")).toHaveText(
    "Enregistré : le site public est à jour.",
  );
  const created = await page.request.get("/api/v1/skills/zustand-e2e");
  expect(created.status()).toBe(200);
  expect((await created.json()).category).toBe("tooling");
  await expect(tag).not.toContainText("à créer");

  // Put back: unlink, save, then delete the Skill.
  await skills(page)
    .getByRole("button", { name: "Retirer Zustand e2e" })
    .click();
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator("form").getByText(/non enregistrée/)).toBeHidden();
  await page.goto("/admin/competences/zustand-e2e");
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Supprimer cette Compétence" })
    .click();
  await expect(page).toHaveURL(/\/admin\/competences$/);
});

test("on a 320 px phone, the search and its suggestions fit the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openElloha(page);
  await search(page).fill("re");
  await expect(skills(page).getByRole("listbox")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, Skill search with suggestions (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await openElloha(page);
    await search(page).fill("re");
    await expect(skills(page).getByRole("listbox")).toBeVisible();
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
