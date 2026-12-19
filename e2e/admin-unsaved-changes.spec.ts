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
const visibility = (page: Page) => skillForm(page).getByLabel("Visibilité");

const leaveDialog = (page: Page) =>
  page.getByRole("dialog", { name: "Modifications non enregistrées" });

async function openSkill(page: Page, id: string) {
  await logIn(page);
  await page.goto("/admin/competences");
  // The table, or its blocks on a phone: the link that shows.
  await page.locator(`main a[href="/admin/competences/${id}"]:visible`).click();
  await expect(skillForm(page)).toBeVisible();
  // The English fields show only beside the French (French alone by default).
  await page
    .getByRole("group", { name: "Langue des champs" })
    .getByRole("button", { name: "FR + EN" })
    .click();
}

test("the bar counts the unsaved changes, and cancelling them brings back the saved values", async ({
  page,
}) => {
  await openSkill(page, "react");
  const original = await englishLabel(page).inputValue();
  await expect(
    page.getByText(/\d+ modifications? non enregistrées?/),
  ).toBeHidden();

  await englishLabel(page).fill("React (e2e)");
  await expect(page.getByText("1 modification non enregistrée")).toBeVisible();
  await visibility(page).selectOption("prive");
  await expect(
    page.getByText("2 modifications non enregistrées"),
  ).toBeVisible();
  // Back to its saved value, a field no longer counts.
  await visibility(page).selectOption("public");
  await expect(page.getByText("1 modification non enregistrée")).toBeVisible();

  await page.getByRole("button", { name: "Annuler les modifications" }).click();
  await expect(
    page.getByText(/\d+ modifications? non enregistrées?/),
  ).toBeHidden();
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
  await expect(
    page.getByText(/\d+ modifications? non enregistrées?/),
  ).toBeHidden();
});

test("⌘S / Ctrl+S saves the open form", async ({ page }) => {
  await openSkill(page, "sass");
  const original = await englishLabel(page).inputValue();
  // The outcome of a save is told by a toast.
  const status = page
    .getByRole("status")
    .filter({ hasText: "Enregistré : le site public est à jour." });

  await englishLabel(page).fill(`${original} (e2e)`);
  await page.keyboard.press("ControlOrMeta+s");
  await expect(status).toBeVisible();
  await expect(
    page.getByText(/\d+ modifications? non enregistrées?/),
  ).toBeHidden();

  await englishLabel(page).fill(original);
  await page.keyboard.press("ControlOrMeta+s");
  await expect(
    page.getByText(/\d+ modifications? non enregistrées?/),
  ).toBeHidden();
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
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(
    page.getByRole("alert").filter({ hasText: /erreurs/ }),
  ).toBeVisible();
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

  await home.click();
  await expect(leaveDialog(page)).toContainText(
    "1 modification n'est pas enregistrée",
  );
  // The safe choice has the focus.
  await expect(
    leaveDialog(page).getByRole("button", { name: "Rester sur la page" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(leaveDialog(page)).toBeHidden();
  await expect(page).toHaveURL(/\/admin\/competences\/react$/);
  await expect(englishLabel(page)).toHaveValue("React (e2e)");

  // Échap stays too.
  await home.click();
  await page.keyboard.press("Escape");
  await expect(leaveDialog(page)).toBeHidden();
  await expect(page).toHaveURL(/\/admin\/competences\/react$/);

  await home.click();
  await leaveDialog(page)
    .getByRole("button", { name: "Quitter sans enregistrer" })
    .click();
  await expect(page).toHaveURL(/\/admin$/);
});

test("changes given up do not follow to the next pages, nor come back", async ({
  page,
}) => {
  await openSkill(page, "react");
  const original = await englishLabel(page).inputValue();
  await englishLabel(page).fill("React (e2e)");
  const nav = page.getByRole("navigation", {
    name: "Navigation du Backoffice",
  });

  await nav.getByRole("link", { name: /^Expériences/ }).click();
  await leaveDialog(page)
    .getByRole("button", { name: "Quitter sans enregistrer" })
    .click();
  await expect(page).toHaveURL(/\/admin\/experiences$/);

  // Next keeps the page left behind, hidden: its form no longer counts.
  await page
    .getByRole("table", { name: "Les Expériences" })
    .getByRole("link", { name: "elloha" })
    .click();
  await expect(page).toHaveURL(/\/admin\/experiences\/elloha$/);
  await expect(leaveDialog(page)).toBeHidden();

  // Back on the Skill, its saved values.
  await nav.getByRole("link", { name: /^Compétences/ }).click();
  await page.locator('main a[href="/admin/competences/react"]:visible').click();
  await expect(englishLabel(page)).toHaveValue(original);
  await expect(
    page.getByText(/\d+ modifications? non enregistrées?/),
  ).toBeHidden();
});

test("going back with unsaved changes asks first", async ({ page }) => {
  await openSkill(page, "react");
  await englishLabel(page).fill("React (e2e)");
  await expect(page.getByText("1 modification non enregistrée")).toBeVisible();

  await page.goBack();
  await leaveDialog(page)
    .getByRole("button", { name: "Rester sur la page" })
    .click();
  await expect(page).toHaveURL(/\/admin\/competences\/react$/);
  await expect(englishLabel(page)).toHaveValue("React (e2e)");

  await page.goBack();
  await leaveDialog(page)
    .getByRole("button", { name: "Quitter sans enregistrer" })
    .click();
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

  const save = page.getByRole("button", { name: "Enregistrer" });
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
  test(`axe, unsaved changes bar and dialog (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await openSkill(page, "react");
    await englishLabel(page).fill("React (e2e)");
    await expect(
      page.getByText("1 modification non enregistrée"),
    ).toBeVisible();
    await page
      .getByRole("navigation", { name: "Navigation du Backoffice" })
      .getByRole("link", { name: "Accueil" })
      .click();
    await expect(leaveDialog(page)).toBeVisible();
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

test("no form shows a change, nor a save button, right after loading", async ({
  page,
}) => {
  await logIn(page);
  for (const path of [
    "/admin/profil-et-contact",
    "/admin/experiences/elloha",
    "/admin/competences/react",
    "/admin/competences/categories/language",
    "/admin/formation/titre-pro-developpeur-web",
    "/admin/projets/ce-site",
    "/admin/projets/nouveau",
  ]) {
    await page.goto(path);
    await expect(page.locator("main form").first()).toBeVisible();
    // Let the counter look at the form once the page is ready.
    await page.waitForLoadState("networkidle");
    // Nothing to save: no save bar, no button.
    await expect(
      page.getByText(/\d+ modifications? non enregistrées?/),
      path,
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Enregistrer" }),
      path,
    ).toHaveCount(0);
  }
});

test("a field typed into as soon as the page shows still counts", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/competences/react");
  // No wait for the page to be ready: the reference is what the server rendered.
  await skillForm(page)
    .getByRole("group", { name: "Libellé" })
    .getByLabel("Français")
    .fill("React (e2e)");

  await expect(page.getByText("1 modification non enregistrée")).toBeVisible();
});

test("the save bar appears with a change and goes once saved", async ({
  page,
}) => {
  await openSkill(page, "sass");
  const save = page.getByRole("button", { name: "Enregistrer" });
  await expect(save).toHaveCount(0);
  // ⌘S without changes does nothing.
  await page.keyboard.press("ControlOrMeta+s");
  await expect(
    page.getByRole("status").filter({ hasText: "Enregistré" }),
  ).toHaveCount(0);

  const original = await englishLabel(page).inputValue();
  await englishLabel(page).fill(`${original} (barre)`);
  await expect(save).toBeVisible();
  await save.click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Enregistré : le site public est à jour." }),
  ).toBeVisible();
  await expect(save).toHaveCount(0);

  await englishLabel(page).fill(original);
  await page.keyboard.press("ControlOrMeta+s");
  await expect(save).toHaveCount(0);
});

test("a Project set in an Experience shows no save bar until a field changes", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/projets");
  // Through a link: the form is rendered in the browser, not by the server.
  await page
    .locator('main a[href="/admin/projets/refonte-saas-elloha"]:visible')
    .click();
  const form = page.getByRole("form", { name: "Projet" });
  await expect(form.getByLabel("Cadre", { exact: true })).toHaveValue("elloha");
  const save = page.getByRole("button", { name: "Enregistrer" });
  await expect(save).toHaveCount(0);

  const end = form.getByLabel("Fin (AAAA-MM, facultatif)");
  const original = await end.inputValue();
  const saved = page
    .getByRole("status")
    .filter({ hasText: "Enregistré : le site public est à jour." });
  await end.fill("2026-12");
  await expect(page.getByText("1 modification non enregistrée")).toBeVisible();
  await save.click();
  await expect(saved).toBeVisible();
  await expect(save).toHaveCount(0);

  // Saved: leaving asks nothing.
  await page.locator('main a[href="/admin/projets"]:visible').first().click();
  await expect(page).toHaveURL(/\/admin\/projets$/);
  await expect(leaveDialog(page)).toBeHidden();

  await page.goto("/admin/projets/refonte-saas-elloha");
  await end.fill(original);
  await save.click();
  await expect(saved.last()).toBeVisible();
  await expect(save).toHaveCount(0);
});
