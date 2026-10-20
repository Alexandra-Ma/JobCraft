import { expect, type Page, test } from "@playwright/test";

async function openProjects(page: Page) {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Routes" })
    .getByRole("button", { name: /^GET \/projects Projets/ })
    .click();
  return page.getByRole("main", { name: "Aperçu" }).getByRole("article");
}

test("un Projet s'ouvre depuis la liste, en étude de cas", async ({ page }) => {
  const article = await openProjects(page);
  await expect(article.getByRole("heading", { level: 2 })).toHaveCount(4);
  await expect(article).toContainText("Livré, non déployé");

  // Toute la carte ouvre le Projet, pas seulement son titre.
  await article
    .getByRole("listitem")
    .filter({ hasText: "Refonte du SaaS elloha" })
    .getByText("En ligne")
    .click({ force: true });

  await expect(
    article.getByRole("heading", { level: 1, name: "Refonte du SaaS elloha" }),
  ).toBeVisible();
  await expect(article).toContainText("En ligne");
  await expect(article).toContainText("Contenu provisoire");
  for (const section of [
    "Contexte",
    "Mon rôle",
    "Compétences mobilisées",
    "Défis et choix",
    "Résultat et statut",
  ]) {
    await expect(
      article.getByRole("heading", { level: 2, name: section }),
    ).toBeVisible();
  }
  await expect(
    article.getByRole("link", { name: "landing page" }),
  ).toHaveAttribute("href", "https://elloha.com");
});

test("une capture s'agrandit dans une boîte de dialogue", async ({ page }) => {
  const article = await openProjects(page);
  await article.getByRole("button", { name: "Ce site" }).click();

  await article.getByRole("button", { name: /^Agrandir/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Fermer" }).click();
  await expect(dialog).toBeHidden();
});

test("on passe d'un Projet au suivant, puis à son Expérience", async ({
  page,
}) => {
  const article = await openProjects(page);
  await article.getByRole("button", { name: "Ce site" }).click();

  await article
    .getByRole("navigation", { name: "Autres projets" })
    .getByRole("button", { name: /Suivant/ })
    .click();
  await expect(
    article.getByRole("heading", { level: 1, name: "Refonte du SaaS elloha" }),
  ).toBeVisible();

  await article.getByRole("button", { name: "elloha", exact: true }).click();
  await expect(
    article.getByRole("heading", {
      level: 1,
      name: "Développeuse web et mobile frontend",
    }),
  ).toBeVisible();
});

test("un Projet inconnu propose les identifiants existants", async ({
  page,
}) => {
  const article = await openProjects(page);
  await article.getByRole("button", { name: "Ce site" }).click();

  await page.getByRole("textbox", { name: /^id/ }).fill("portfolio-2019");
  await expect(
    article.getByRole("heading", { level: 1, name: "Ressource introuvable" }),
  ).toBeVisible();

  await article.getByRole("button", { name: /suivi-maraudes/ }).click();
  await expect(
    article.getByRole("heading", {
      level: 1,
      name: "Application de suivi des maraudes",
    }),
  ).toBeVisible();
  await expect(page.getByRole("textbox", { name: /^id/ })).toHaveValue(
    "suivi-maraudes",
  );
});

test("Précédent et Suivant bouclent, et remontent en haut du Projet affiché", async ({
  page,
}) => {
  const article = await openProjects(page);
  await article.getByRole("button", { name: "Ce site" }).click();
  const nav = article.getByRole("navigation", { name: "Autres projets" });

  // Le premier Projet a lui aussi un précédent : le dernier.
  await nav.scrollIntoViewIfNeeded();
  await nav.getByRole("button", { name: /Précédent/ }).click();

  const heading = article.getByRole("heading", {
    level: 1,
    name: "Application de suivi des maraudes",
  });
  await expect(heading).toBeInViewport();
  await expect(heading).toBeFocused();

  await nav.scrollIntoViewIfNeeded();
  await nav.getByRole("button", { name: /Suivant/ }).click();
  await expect(
    article.getByRole("heading", { level: 1, name: "Ce site" }),
  ).toBeInViewport();
});
