import AxeBuilder from "@axe-core/playwright";
import { logIn, openSection } from "./admin-login";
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
  await form.getByRole("button", { name: "Enregistrer" }).click();

  await expect(page).toHaveURL(/\/admin\/experiences$/);
  await expect(
    page.getByRole("link", { name: "Formatrice React (test e2e)" }),
  ).toBeVisible();
  expect(await experienceIds(page)).toContain("formatrice-react-test-e2e");
  await expect(sidebarLink).toHaveAccessibleName(`Expériences ${before + 1}`);

  await page.getByRole("link", { name: "Formatrice React (test e2e)" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Supprimer cette Expérience" })
    .click();

  await expect(page).toHaveURL(/\/admin\/experiences$/);
  expect(await experienceIds(page)).not.toContain("formatrice-react-test-e2e");
  await expect(sidebarLink).toHaveAccessibleName(`Expériences ${before}`);
});

test("une Compétence encore citée ne se supprime pas, et on voit par quoi", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/competences/react");
  page.once("dialog", (dialog) => dialog.accept());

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
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(form.getByRole("status")).toContainText("erreurs");

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

  expect(results.violations).toEqual([]);
});
