import { expect, type Page, test } from "@playwright/test";

async function openExperiences(page: Page) {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Routes" })
    .getByRole("button", { name: /^GET \/experiences Parcours/ })
    .click();
  return page.getByRole("main", { name: "Aperçu" }).getByRole("article");
}

test("le parcours tech est détaillé, le parcours antérieur condensé", async ({
  page,
}) => {
  const article = await openExperiences(page);

  const detailed = article.getByRole("region", { name: "Développement" });
  const condensed = article.getByRole("region", { name: "Avant le code" });
  await expect(detailed.getByRole("heading", { level: 3 })).toHaveCount(3);
  await expect(detailed).toContainText("mars 2025 – aujourd'hui");
  await expect(detailed).toContainText("Mise en place des tests E2E", {
    ignoreCase: true,
  });
  await expect(condensed.getByRole("listitem")).toHaveCount(5);
  await expect(condensed).toContainText("Agent de production agroalimentaire");
  await expect(condensed).not.toContainText("tablettes de chocolat");
});

test("un domaine demandé explicitement est détaillé", async ({ page }) => {
  const article = await openExperiences(page);

  await page
    .getByRole("group", { name: /domain/ })
    .getByText("legal", { exact: true })
    .click();

  const legal = article.getByRole("region", { name: "Juridique" });
  await expect(legal).toContainText("Enregistrement des actes de mutation");
  await expect(
    article.getByRole("region", { name: "Avant le code" }),
  ).toHaveCount(0);
});

test("d'une Expérience à une Compétence, et retour", async ({ page }) => {
  const article = await openExperiences(page);

  await article
    .getByRole("button", { name: "Développeuse web fullstack et mobile" })
    .click();
  await expect(
    article.getByRole("heading", {
      level: 1,
      name: "Développeuse web fullstack et mobile",
    }),
  ).toBeVisible();
  await expect(page.getByRole("textbox", { name: /^id/ })).toHaveValue(
    "gdd-keller-williams",
  );

  await article.getByRole("button", { name: "React Native" }).click();
  await expect(
    article.getByRole("heading", { level: 1, name: "React Native" }),
  ).toBeVisible();

  await article
    .getByRole("button", { name: /Développeuse web fullstack et mobile/ })
    .click();
  await expect(
    article.getByRole("heading", { level: 2, name: "Missions" }),
  ).toBeVisible();
});

test("Précédent et Suivant parcourent les Expériences en boucle, en remontant en haut", async ({
  page,
}) => {
  const article = await openExperiences(page);
  await article
    .getByRole("button", { name: "Développeuse web et mobile frontend" })
    .click();
  const nav = article.getByRole("navigation", { name: "Autres expériences" });

  await nav.scrollIntoViewIfNeeded();
  await nav.getByRole("button", { name: /Précédent/ }).click();
  const heading = article.getByRole("heading", {
    level: 1,
    name: "Agent de production agroalimentaire",
  });
  await expect(heading).toBeInViewport();
  await expect(heading).toBeFocused();

  await nav.scrollIntoViewIfNeeded();
  await nav.getByRole("button", { name: /Suivant/ }).click();
  await expect(
    article.getByRole("heading", {
      level: 1,
      name: "Développeuse web et mobile frontend",
    }),
  ).toBeInViewport();
});
