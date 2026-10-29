import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

// The tests database is shared: what a test saves, it puts back.

const skillForm = (page: Page) =>
  page.getByRole("form", { name: "Compétence" });
const englishLabel = (page: Page) =>
  skillForm(page)
    .getByRole("group", { name: "Libellé" })
    .getByLabel("Anglais (facultatif)");
const level = (page: Page) => skillForm(page).getByLabel("Niveau (facultatif)");

async function openSkill(page: Page, id: string) {
  await logIn(page);
  await page.goto("/admin/competences");
  await page
    .getByRole("region", { name: "Compétences" })
    .locator(`a[href="/admin/competences/${id}"]`)
    .click();
  await expect(skillForm(page)).toBeVisible();
}

test("the bar counts the unsaved changes, and cancelling them brings back the saved values", async ({
  page,
}) => {
  await openSkill(page, "react");
  const original = await englishLabel(page).inputValue();
  await expect(page.getByText(/non enregistrée/)).toBeHidden();

  await englishLabel(page).fill("React (e2e)");
  await expect(page.getByText("1 modification non enregistrée")).toBeVisible();
  await level(page).fill("expert");
  await expect(
    page.getByText("2 modifications non enregistrées"),
  ).toBeVisible();
  // Back to its saved value, a field no longer counts.
  await level(page).fill("");
  await expect(page.getByText("1 modification non enregistrée")).toBeVisible();

  await page.getByRole("button", { name: "Annuler les modifications" }).click();
  await expect(page.getByText(/non enregistrée/)).toBeHidden();
  await expect(englishLabel(page)).toHaveValue(original);
});

test("Profile and Contact share one bar and one save button", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/profil-et-contact");
  const form = page.getByRole("form", { name: "Profil et Contact" });
  await form
    .getByRole("region", { name: "Profil" })
    .getByLabel("Localisation")
    .fill("Perpignan (e2e)");
  await form
    .getByRole("region", { name: "Contact" })
    .getByLabel("Téléphone")
    .fill("06 00 00 00 00");

  await expect(
    page.getByText("2 modifications non enregistrées"),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Enregistrer" })).toHaveCount(
    1,
  );
  await page.getByRole("button", { name: "Annuler les modifications" }).click();
  await expect(page.getByText(/non enregistrée/)).toBeHidden();
});

test("⌘S / Ctrl+S saves the open form", async ({ page }) => {
  await openSkill(page, "sass");
  const original = await englishLabel(page).inputValue();
  const status = skillForm(page).getByRole("status");

  await englishLabel(page).fill(`${original} (e2e)`);
  await page.keyboard.press("ControlOrMeta+s");
  await expect(status).toHaveText("Enregistré : le site public est à jour.");
  await expect(page.getByText(/non enregistrée/)).toBeHidden();

  await englishLabel(page).fill(original);
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText(/non enregistrée/)).toBeHidden();
  await expect(englishLabel(page)).toHaveValue(original);
});

test("an invalid field keeps its message, and the changes stay unsaved", async ({
  page,
}) => {
  await openSkill(page, "react");
  const french = skillForm(page)
    .getByRole("group", { name: "Libellé" })
    .getByLabel("Français");
  const original = await englishLabel(page).inputValue();
  await french.fill("");
  await englishLabel(page).fill("React (e2e)");
  await skillForm(page).getByRole("button", { name: "Enregistrer" }).click();

  await expect(skillForm(page).getByRole("status")).toContainText("erreurs");
  await expect(french).toHaveAttribute("aria-invalid", "true");
  await expect(
    page.getByText("2 modifications non enregistrées"),
  ).toBeVisible();

  await page.getByRole("button", { name: "Annuler les modifications" }).click();
  await expect(french).toHaveValue("React");
  await expect(englishLabel(page)).toHaveValue(original);
  await expect(french).not.toHaveAttribute("aria-invalid", "true");
});

test("following a link with unsaved changes asks first", async ({ page }) => {
  await openSkill(page, "react");
  await englishLabel(page).fill("React (e2e)");
  const home = page
    .getByRole("navigation", { name: "Navigation du Backoffice" })
    .getByRole("link", { name: "Accueil" });

  page.once("dialog", (dialog) => dialog.dismiss());
  await home.click();
  await expect(page).toHaveURL(/\/admin\/competences\/react$/);
  await expect(englishLabel(page)).toHaveValue("React (e2e)");

  page.once("dialog", (dialog) => dialog.accept());
  await home.click();
  await expect(page).toHaveURL(/\/admin$/);
});

test("going back with unsaved changes asks first", async ({ page }) => {
  await openSkill(page, "react");
  await englishLabel(page).fill("React (e2e)");
  await expect(page.getByText("1 modification non enregistrée")).toBeVisible();

  page.once("dialog", (dialog) => dialog.dismiss());
  await page.goBack();
  await expect(page).toHaveURL(/\/admin\/competences\/react$/);
  await expect(englishLabel(page)).toHaveValue("React (e2e)");

  page.once("dialog", (dialog) => dialog.accept());
  await page.goBack();
  await expect(page).toHaveURL(/\/admin\/competences$/);
});

test("closing the tab with unsaved changes asks first", async ({ page }) => {
  await openSkill(page, "react");
  await englishLabel(page).fill("React (e2e)");
  await expect(page.getByText("1 modification non enregistrée")).toBeVisible();

  const dialog = page.waitForEvent("dialog");
  await page.close({ runBeforeUnload: true });
  const shown = await dialog;
  expect(shown.type()).toBe("beforeunload");
  await shown.accept();
});

test("on a 320 px phone, the bar stays above the tab bar", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openSkill(page, "react");
  await englishLabel(page).fill("React (e2e)");

  const save = skillForm(page).getByRole("button", { name: "Enregistrer" });
  await expect(save).toBeInViewport();
  const tabBar = page.getByRole("navigation", {
    name: "Navigation du Backoffice",
  });
  const saveBox = await save.boundingBox();
  const tabBox = await tabBar.boundingBox();
  expect(saveBox && tabBox && saveBox.y + saveBox.height).toBeLessThanOrEqual(
    tabBox?.y ?? 0,
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, unsaved changes bar (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openSkill(page, "react");
    await englishLabel(page).fill("React (e2e)");
    await expect(
      page.getByText("1 modification non enregistrée"),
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
