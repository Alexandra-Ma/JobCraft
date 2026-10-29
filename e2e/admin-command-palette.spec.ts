import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const palette = (page: Page) =>
  page.getByRole("dialog", { name: "Palette de commandes" });
const search = (page: Page) =>
  palette(page).getByRole("combobox", {
    name: "Rechercher dans le Backoffice",
  });

/** ⌘K / Ctrl+K, once the page listens (hydrated): pressed again until the palette shows. */
async function openWithKeyboard(page: Page) {
  await expect(async () => {
    await page.keyboard.press("ControlOrMeta+k");
    await expect(palette(page)).toBeVisible({ timeout: 500 });
  }).toPass();
}

test("open an element of the Corpus by its name, with the keyboard only", async ({
  page,
}) => {
  await logIn(page);
  await openWithKeyboard(page);
  await expect(search(page)).toBeFocused();
  // Nothing typed: the sections and the actions.
  await expect(
    palette(page).getByRole("group", { name: "Sections" }),
  ).toBeVisible();

  await page.keyboard.type("elloha");
  const first = palette(page).getByRole("option").first();
  await expect(first).toContainText("Expérience · elloha");
  await expect(first).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/admin\/experiences\/elloha$/);
  await expect(palette(page)).toBeHidden();
});

test("create an element and go to a section, with the keyboard only", async ({
  page,
}) => {
  await logIn(page);
  await openWithKeyboard(page);
  await page.keyboard.type("nouveau projet");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin\/projets\/nouveau$/);

  await openWithKeyboard(page);
  // « accueil » alone also finds an Experience; every word must match.
  await page.keyboard.type("accueil section");
  await expect(palette(page).getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin$/);
});

test("Échap closes the palette and gives the focus back", async ({ page }) => {
  await logIn(page);
  const button = page.getByRole("button", { name: "Rechercher" });
  await expect(button).toHaveCSS("cursor", "pointer");
  await button.click();
  await expect(search(page)).toBeFocused();
  await page.keyboard.type("zzz introuvable");
  await expect(palette(page).getByText("Aucun résultat.")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(palette(page)).toBeHidden();
  await expect(button).toBeFocused();
});

test("leaving unsaved changes from the palette asks first", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/competences/react");
  await page
    .getByRole("form", { name: "Compétence" })
    .getByRole("group", { name: "Libellé" })
    .getByLabel("Français")
    .fill("React (e2e)");
  await page.keyboard.press("ControlOrMeta+k");
  await page.keyboard.type("accueil section");
  await page.keyboard.press("Enter");

  const leave = page.getByRole("dialog", {
    name: "Modifications non enregistrées",
  });
  await expect(leave).toBeVisible();
  await leave.getByRole("button", { name: "Rester sur la page" }).click();
  await expect(page).toHaveURL(/\/admin\/competences\/react$/);
});

test("on a 320 px phone, the tab bar opens the palette, which fits the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await page.getByRole("button", { name: "Rechercher" }).click();
  await expect(palette(page)).toBeVisible();
  await page.keyboard.type("react");
  const box = await palette(page).boundingBox();
  expect(
    (box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 999) <= 320,
  ).toBe(true);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, palette open with results (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await openWithKeyboard(page);
    await page.keyboard.type("re");
    await expect(palette(page).getByRole("option").first()).toBeVisible();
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
