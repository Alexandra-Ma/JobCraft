import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const nav = (page: Page) =>
  page.getByRole("navigation", { name: "Navigation du Backoffice" });

/** An Annonce saved on its own: its page. New at each run, retries included. */
async function annonce(page: Page, job: string) {
  await page.goto("/admin/annonces/nouvelle");
  const form = page.getByRole("form", { name: "Annonce" });
  await form
    .getByLabel("Texte de l'Annonce")
    .fill(`${job}\nEntreprise : Kramerica\nCompétences : React`);
  await form.getByRole("button", { name: "Analyser l'Annonce" }).click();
  await expect(form.getByLabel("Poste", { exact: true })).toHaveValue(job);
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
  await expect(page).toHaveURL(/\/admin\/annonces\/\d+$/);
  return new URL(page.url()).pathname;
}

/** Creates the Candidature of the Annonce open, to send or sent today. */
async function createCandidature(page: Page, sent: boolean) {
  const form = page.getByRole("form", { name: "Créer la Candidature" });
  if (sent) await form.getByLabel("Envoyée").check();
  await form
    .getByRole("button", {
      name: /^(Retenir et ouvrir|Figer, marquer envoyée et ouvrir)$/,
    })
    .click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);
}

const job = (name: string) => `${name} ${Date.now().toString(36)}`;

/** The column of the Kanban by its title, and the card of a Candidature. */
const column = (page: Page, title: string) =>
  page.getByRole("region", { name: new RegExp(`^${title} \\d+$`) });
const card = (page: Page, label: string) =>
  page.getByRole("listitem").filter({ hasText: label });

test("the sidebar leads to the Kanban, a link away from the Liste", async ({
  page,
}) => {
  await logIn(page);
  await nav(page)
    .getByRole("link", { name: /^Kanban/ })
    .click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/kanban$/);
  await expect(
    page.getByRole("heading", { level: 1, name: /^Candidatures/ }),
  ).toBeVisible();
  for (const title of [
    "À envoyer",
    "Envoyée",
    "Relancée",
    "Entretien",
    "Offre",
    "Clôturées",
  ]) {
    await expect(column(page, title)).toBeVisible();
  }
  await page.getByRole("link", { name: "Voir la Liste" }).click();
  await expect(page).toHaveURL(/\/admin\/candidatures$/);
});

test("drag a card to Envoyée, then to Relancée: a Relance; « Annuler » undoes it", async ({
  page,
}) => {
  const label = job("Dev Kanban");
  await logIn(page);
  await annonce(page, label);
  await createCandidature(page, false);
  await page.goto("/admin/candidatures/kanban");

  await card(page, label).dragTo(
    column(page, "Envoyée").getByRole("list", { name: "envoyée" }),
  );
  await expect(
    page.getByRole("status").filter({ hasText: "Statut changé : envoyée." }),
  ).toBeVisible();
  await expect(column(page, "Envoyée")).toContainText(label);

  await card(page, label).dragTo(
    column(page, "Relancée").getByRole("list", { name: "relancée" }),
  );
  const toast = page
    .getByRole("status")
    .filter({ hasText: "Relance enregistrée." });
  await expect(toast).toBeVisible();
  await expect(column(page, "Relancée")).toContainText(label);
  await expect(card(page, label)).toContainText("1 relance");

  // The toast of the move to Envoyée may still show its own « Annuler »: the last one.
  await toast.getByRole("button", { name: "Annuler" }).last().click();
  await expect(column(page, "Envoyée")).toContainText(label);
});

test("the menu of a card moves it, Relancer adds a Relance, a refused one goes to Clôturées", async ({
  page,
}) => {
  const label = job("Dev Menu");
  await logIn(page);
  await annonce(page, label);
  await createCandidature(page, true);
  await page.goto("/admin/candidatures/kanban");

  await card(page, label)
    .getByRole("button", { name: `Relancer « ${label} · Kramerica »` })
    .click();
  await expect(column(page, "Relancée")).toContainText(label);

  await card(page, label)
    .getByLabel(`Statut de « ${label} · Kramerica »`)
    .selectOption({ label: "refusée" });
  await expect(
    column(page, "Clôturées").getByRole("list", { name: "refusée" }),
  ).toContainText(label);
});

test("a draft CV keeps its card in « À envoyer »: the refusal says why", async ({
  page,
}) => {
  const label = job("Dev Draft");
  await logIn(page);
  const saved = await annonce(page, label);
  await page
    .getByRole("region", { name: "CV", exact: true })
    .getByRole("button", { name: "Générer un CV" })
    .click();
  // A generation takes longer while other tests generate too.
  await expect(page.getByRole("region", { name: "Rapport" })).toBeVisible({
    timeout: 15_000,
  });
  await page.goto(saved);
  await createCandidature(page, false);
  await page.goto("/admin/candidatures/kanban");

  await card(page, label).dragTo(
    column(page, "Envoyée").getByRole("list", { name: "envoyée" }),
  );
  await expect(
    page.getByRole("alert").filter({ hasText: "brouillon" }),
  ).toBeVisible();
  await expect(column(page, "À envoyer")).toContainText(label);
});

test("the filter by type is kept from the Kanban to the Liste", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/candidatures/kanban");
  await page
    .getByRole("navigation", { name: "Filtrer par type" })
    .getByRole("link", { name: "Transmission" })
    .click();
  await expect(page).toHaveURL(/kanban\?badge=Transmission$/);
  await page.getByRole("link", { name: "Voir la Liste" }).click();
  await expect(page).toHaveURL(/\/admin\/candidatures\?badge=Transmission$/);
});

test("on a 320 px phone, the Candidatures tab opens the Kanban, one column at a time", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await nav(page).getByRole("link", { name: "Candidatures" }).click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/kanban$/);
  await expect(
    nav(page).getByRole("link", { name: "Candidatures" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(column(page, "À envoyer")).toBeVisible();
  await expect(column(page, "Envoyée")).toBeHidden();

  await page.getByLabel("Colonne").selectOption({ index: 1 });
  await expect(column(page, "Envoyée")).toBeVisible();
  await expect(column(page, "À envoyer")).toBeHidden();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, the Kanban (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await annonce(page, job(`Dev axe ${colorScheme}`));
    await createCandidature(page, true);
    await page.goto("/admin/candidatures/kanban");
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
