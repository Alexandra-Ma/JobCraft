import AxeBuilder from "@axe-core/playwright";
import { confirmDeletion, logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const searches = "/admin/candidatures/recherches";

/**
 * Saves a Recherche on the whole of France (no commune to look up: no network in the
 * tests), then its page. New at each run, retries included: the database outlives a retry.
 */
async function saveSearch(page: Page, name: string) {
  await page.goto(`${searches}/nouvelle`);
  const form = page.getByRole("form", { name: "Profil de recherche" });
  await form.getByLabel("Nom").fill(name);
  await form.getByLabel("Mots-clés").fill("développeur react");
  await form.getByLabel("France entière").check();
  await form.getByLabel("Télétravail").check();
  await form.getByLabel("Mots exclus (facultatif)").fill("senior, stage");
  await expect(form.getByLabel("LinkedIn")).toBeChecked();
  await expect(form.getByLabel("Indeed")).toBeDisabled();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/recherches\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  return new URL(page.url()).pathname;
}

test("create a Recherche, find it in the list, pause it, delete it", async ({
  page,
}) => {
  const name = `Dev React ${Date.now().toString(36)}`;
  await logIn(page);
  await page
    .getByRole("navigation", { name: "Navigation du Backoffice" })
    .getByRole("link", { name: "Profils de recherche" })
    .click();
  await expect(page).toHaveURL(searches);
  const path = await saveSearch(page, name);

  await page.goto(searches);
  const table = page.getByRole("table", { name: "Les Profils de recherche" });
  const row = table.getByRole("row").filter({ hasText: name });
  await expect(row).toContainText("France entière");
  await expect(row).toContainText("LinkedIn");
  await expect(row).toContainText("active");

  await page.goto(path);
  const form = page.getByRole("form", { name: "Profil de recherche" });
  await expect(form.getByLabel("Mots exclus (facultatif)")).toHaveValue(
    "senior, stage",
  );
  await form.getByLabel(/^En pause/).check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Profil de recherche enregistré." }),
  ).toBeVisible();
  await page.goto(searches);
  await expect(table.getByRole("row").filter({ hasText: name })).toContainText(
    "en pause",
  );

  await page.goto(path);
  await confirmDeletion(page, "ce Profil de recherche");
  await expect(page).toHaveURL(searches);
  await expect(table.getByRole("row").filter({ hasText: name })).toHaveCount(0);
});

test("a commune not chosen from the list is refused beside its field", async ({
  page,
}) => {
  await logIn(page);
  await page.goto(`${searches}/nouvelle`);
  const form = page.getByRole("form", { name: "Profil de recherche" });
  await form.getByLabel("Nom").fill("Sans commune");
  await form.getByLabel("Mots-clés").fill("développeur web");
  // One letter: too short to look the communes up (no network in the tests).
  await form.getByRole("combobox", { name: "Commune" }).fill("N");
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(form.getByRole("combobox", { name: "Commune" })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(form).toContainText(
    "Choisissez une commune dans la liste, ou « France entière ».",
  );
});

test("the Recherches at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  for (const path of [searches, `${searches}/nouvelle`]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, the form of a Recherche (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await page.goto(`${searches}/nouvelle`);
    await expect(
      page.getByRole("form", { name: "Profil de recherche" }),
    ).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}
