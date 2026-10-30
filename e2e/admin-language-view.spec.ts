import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

// The tests database is shared: what a test saves, it puts back.

const toggle = (page: Page) =>
  page.getByRole("group", { name: "Langue des champs" });
const titleGroup = (page: Page) =>
  page
    .getByRole("form", { name: "Expérience" })
    .getByRole("group", { name: "Intitulé du poste" });

async function openElloha(page: Page) {
  await logIn(page);
  await page.goto("/admin/experiences/elloha");
  await expect(titleGroup(page)).toBeVisible();
}

test("French by default, then English or side by side, remembered on the device", async ({
  page,
}) => {
  await openElloha(page);
  const french = titleGroup(page).getByLabel("Français");
  const english = titleGroup(page).getByLabel("Anglais (facultatif)");
  await expect(
    toggle(page).getByRole("button", { name: "FR", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(french).toBeVisible();
  await expect(english).toBeHidden();

  const englishView = toggle(page).getByRole("button", {
    name: "EN",
    exact: true,
  });
  await expect(englishView).toHaveCSS("cursor", "pointer");
  await englishView.click();
  await expect(french).toBeHidden();
  await expect(english).toBeVisible();

  await page.reload();
  await expect(english).toBeVisible();
  await expect(french).toBeHidden();

  await toggle(page).getByRole("button", { name: "FR + EN" }).click();
  await expect(french).toBeVisible();
  await expect(english).toBeVisible();
  const frenchBox = await french.boundingBox();
  const englishBox = await english.boundingBox();
  expect(frenchBox?.y).toBe(englishBox?.y);
});

test("saving in the French view keeps the English", async ({ page }) => {
  await openElloha(page);
  const english = titleGroup(page).getByLabel("Anglais (facultatif)");
  await toggle(page).getByRole("button", { name: "FR + EN" }).click();
  const originalEnglish = await english.inputValue();
  expect(originalEnglish).not.toBe("");

  await toggle(page).getByRole("button", { name: "FR", exact: true }).click();
  const place = page
    .getByRole("form", { name: "Expérience" })
    .getByLabel("Lieu", { exact: true });
  const originalPlace = await place.inputValue();
  await place.fill(`${originalPlace} (e2e)`);
  await page.keyboard.press("ControlOrMeta+s");
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Enregistré : le site public est à jour." }),
  ).toBeVisible();

  await page.reload();
  await toggle(page).getByRole("button", { name: "FR + EN" }).click();
  await expect(english).toHaveValue(originalEnglish);

  await place.fill(originalPlace);
  await page.keyboard.press("ControlOrMeta+s");
  await expect(place).toHaveValue(originalPlace);
  await expect(
    page.getByText(/\d+ modifications? non enregistrées?/),
  ).toBeHidden();
});

test("a field with an error shows, even in the other language's view", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/competences/react");
  const form = page.getByRole("form", { name: "Compétence" });
  const label = form.getByRole("group", { name: "Libellé" });
  await toggle(page).getByRole("button", { name: "FR + EN" }).click();
  await label.getByLabel("Français").fill("");
  await label.getByLabel("Anglais (facultatif)").fill("React (e2e)");

  await toggle(page).getByRole("button", { name: "EN", exact: true }).click();
  await expect(label.getByLabel("Français")).toBeHidden();
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(label.getByLabel("Français")).toBeVisible();
  await expect(label.getByLabel("Français")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
});

test("on a 320 px phone, side by side stacks the two languages", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openElloha(page);
  await toggle(page).getByRole("button", { name: "FR + EN" }).click();
  const frenchBox = await titleGroup(page).getByLabel("Français").boundingBox();
  const englishBox = await titleGroup(page)
    .getByLabel("Anglais (facultatif)")
    .boundingBox();
  expect(englishBox?.y ?? 0).toBeGreaterThan(frenchBox?.y ?? 0);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, English view (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openElloha(page);
    await toggle(page).getByRole("button", { name: "EN", exact: true }).click();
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
