import AxeBuilder from "@axe-core/playwright";
import { confirmDeletion, logIn, openSection } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const experienceIds = async (page: Page) =>
  (await (await page.request.get("/api/v1/experiences")).json()).data.map(
    (experience: { id: string }) => experience.id,
  );

test("créer une Expérience la publie sur l'API, la supprimer la retire", async ({
  page,
}) => {
  await logIn(page);
  await openSection(page, "Expériences");
  // The sidebar count follows creations and deletions without a reload.
  const sidebarLink = page
    .getByRole("navigation", { name: "Navigation du Backoffice" })
    .getByRole("link", { name: /^Expériences/ });
  const before = Number((await sidebarLink.textContent())?.replace(/\D/g, ""));
  await page.getByRole("link", { name: "Ajouter une Expérience" }).click();
  const form = page.getByRole("form", { name: "Expérience" });

  await form
    .getByRole("group", { name: "Intitulé du poste" })
    .getByLabel("Français")
    .fill("Formatrice React (test e2e)");
  await expect(form.getByLabel("Identifiant")).toHaveValue(
    "formatrice-react-test-e2e",
  );
  await form
    .getByLabel("Employeur", { exact: true })
    .fill("Organisme de formation");
  await form.getByLabel("Lieu", { exact: true }).fill("Perpignan");
  await form.getByLabel("Début (AAAA-MM)").fill("2031-01");
  await form
    .getByRole("group", { name: "Mission 1" })
    .getByLabel("Français")
    .fill("Former des développeurs à React");
  await form
    .getByRole("combobox", { name: "Ajouter une Compétence" })
    .fill("React");
  await form
    .getByRole("option", { name: /^React\b/ })
    .first()
    .click();
  await expect(
    form.getByRole("button", { name: "Retirer React", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(page).toHaveURL(/\/admin\/experiences$/);
  const created = page.getByRole("status").filter({
    hasText: "Création effectuée : « Formatrice React (test e2e) ».",
  });
  await expect(created).toBeVisible();
  // A green icon, and the text centred on it.
  const icon = created.locator("svg").first();
  await expect(icon).toHaveCSS("color", "rgb(21, 128, 61)");
  const iconBox = await icon.boundingBox();
  const textBox = await created.locator("p").boundingBox();
  expect(
    Math.abs(
      (iconBox?.y ?? 0) +
        (iconBox?.height ?? 0) / 2 -
        ((textBox?.y ?? 0) + (textBox?.height ?? 0) / 2),
    ),
  ).toBeLessThanOrEqual(1);
  await created.getByRole("button", { name: "Fermer le message" }).click();
  const row = page
    .getByRole("table", { name: "Les Expériences" })
    .getByRole("row")
    .filter({ hasText: "Formatrice React (test e2e)" });
  await expect(row).toContainText("Organisme de formation");
  expect(await experienceIds(page)).toContain("formatrice-react-test-e2e");
  await expect(sidebarLink).toHaveAccessibleName(`Expériences ${before + 1}`);

  await row.getByRole("link", { name: "Organisme de formation" }).click();
  await confirmDeletion(page, "cette Expérience");

  await expect(page).toHaveURL(/\/admin\/experiences$/);
  // Told on the list it goes back to, in a toast that can be closed.
  const toast = page.getByRole("status").filter({
    hasText: "Suppression effectuée : « Formatrice React (test e2e) ».",
  });
  await expect(toast).toBeVisible();
  await toast.getByRole("button", { name: "Fermer le message" }).click();
  await expect(toast).toBeHidden();
  expect(await experienceIds(page)).not.toContain("formatrice-react-test-e2e");
  await expect(sidebarLink).toHaveAccessibleName(`Expériences ${before}`);
});

test("une Compétence encore citée ne se supprime pas, et on voit par quoi", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/competences/react");

  await page
    .getByRole("button", { name: "Supprimer cette Compétence" })
    .click();

  await expect(page.getByText("Suppression impossible")).toBeVisible();
  await expect(
    page.getByRole("listitem").filter({ hasText: "Projet « Ce site »" }),
  ).toBeVisible();
  const skill = await page.request.get("/api/v1/skills/react");
  expect(skill.status()).toBe(200);

  await page.getByRole("link", { name: "Projet « Ce site »" }).click();
  await expect(page).toHaveURL(/\/admin\/projets\/ce-site$/);
});

test("axe, formulaire d'Expérience avec des erreurs", async ({ page }) => {
  await logIn(page);
  await page.goto("/admin/experiences/nouvelle");
  const form = page.getByRole("form", { name: "Expérience" });
  // A change shows the save bar; the required fields stay empty.
  await form.getByLabel("Lieu").fill("Perpignan");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: /erreurs/ }),
  ).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

  expect(results.violations).toEqual([]);
});

test("the deletion asks in a dialog; Annuler and Échap keep the element", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/formation");
  await page
    .getByRole("table", { name: "La Formation" })
    .getByRole("link")
    .filter({ hasText: "Titre professionnel" })
    .click();
  await expect(page).toHaveURL(/\/admin\/formation\/[a-z0-9-]+$/);
  const url = page.url();
  const button = page.getByRole("button", {
    name: "Supprimer cette Formation",
  });
  const dialog = page.getByRole("dialog", {
    name: "Supprimer cette Formation ?",
  });

  await button.click();
  await expect(dialog).toBeVisible();
  // The safe choice has the focus.
  await expect(dialog.getByRole("button", { name: "Annuler" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();

  await button.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(page.url()).toBe(url);
});

test("following a usage from the « impossible » dialog closes it", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/competences/categories/frontend");
  await page.getByRole("button", { name: "Supprimer cette Catégorie" }).click();
  const dialog = page.getByRole("dialog", { name: "Suppression impossible" });
  await expect(dialog).toContainText("Compétence « React »");

  await dialog.getByRole("link", { name: "Compétence « React »" }).click();
  await expect(page).toHaveURL(/\/admin\/competences\/react$/);
  await expect(dialog).toBeHidden();
  // The page behind is usable: nothing left inert.
  await page
    .getByRole("navigation", { name: "Navigation du Backoffice" })
    .getByRole("link", { name: "Accueil" })
    .click();
  await expect(page).toHaveURL(/\/admin$/);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, deletion refused in a dialog (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await page.goto("/admin/competences/react");
    await page
      .getByRole("button", { name: "Supprimer cette Compétence" })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Suppression impossible" }),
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
