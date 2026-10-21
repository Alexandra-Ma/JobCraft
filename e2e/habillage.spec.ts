import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const preview = (page: Page) => page.getByRole("main", { name: "Aperçu" });
const request = (page: Page) => page.getByRole("region", { name: "Requête" });
const habillageButton = (page: Page, name: string) =>
  page.getByRole("group", { name: "Habillage" }).getByRole("button", { name });
const renduButton = (page: Page, name: string) =>
  page.getByRole("group", { name: "Rendu" }).getByRole("button", { name });
const storedHabillage = (page: Page) =>
  page.evaluate(() => localStorage.getItem("cv:habillage"));

async function expectPortfolio(page: Page) {
  await expect(preview(page).getByRole("heading", { level: 1 })).toBeVisible();
  await expect(request(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Paramètres" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("group", { name: "Rendu" })).toHaveCount(0);
}

test("sans choix enregistré, l'Habillage API est affiché", async ({ page }) => {
  await page.goto("/");
  await expect(request(page).getByTestId("curl-command")).toBeVisible();
  await expect(habillageButton(page, "API")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("en Portfolio, ni curl, ni paramètres, ni sélecteur de Rendu, et le choix est mémorisé", async ({
  page,
}) => {
  await page.goto("/?route=/experiences&rendu=json");
  await expect(renduButton(page, "JSON")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await habillageButton(page, "Portfolio").click();
  await expectPortfolio(page);
  // Le Rendu Humain est imposé, sans toucher au Rendu mémorisé.
  await expect(
    preview(page).getByRole("heading", { name: "Parcours" }),
  ).toBeVisible();
  await expect(page.getByText("Habillage Portfolio activé")).toBeAttached();
  expect(await storedHabillage(page)).toBe("portfolio");

  await page.reload();
  await expectPortfolio(page);
});

test("changer d'Habillage garde la Route courante et rend le Rendu mémorisé", async ({
  page,
}) => {
  await page.goto("/?route=/projects/refonte-saas-elloha&rendu=json");
  await expect(preview(page)).toContainText('"id": "refonte-saas-elloha"');

  await habillageButton(page, "Portfolio").click();
  await expect(
    preview(page).getByRole("heading", {
      level: 1,
      name: "Refonte du SaaS elloha",
    }),
  ).toBeVisible();
  await expect(page).toHaveURL(/route=%2Fprojects%2Frefonte-saas-elloha/);

  await habillageButton(page, "API").click();
  await expect(renduButton(page, "JSON")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(request(page).getByTestId("curl-command")).toContainText(
    "/api/v1/projects/refonte-saas-elloha",
  );
});

test("un lien partagé impose l'Habillage sans l'enregistrer", async ({
  page,
}) => {
  await page.goto("/?route=/skills&habillage=portfolio");
  await expectPortfolio(page);
  expect(await storedHabillage(page)).toBeNull();

  // Le lien garde son Habillage tant que le visiteur navigue.
  await page
    .getByRole("navigation", { name: "Routes" })
    .getByRole("button", { name: /\/education/ })
    .click();
  await expect(page).toHaveURL(/habillage=portfolio/);

  // Un choix du visiteur remplace celui du lien, et l'enregistre.
  await habillageButton(page, "API").click();
  await expect(request(page).getByTestId("curl-command")).toBeVisible();
  await expect(page).not.toHaveURL(/habillage=/);
  expect(await storedHabillage(page)).toBe("api");
});

test("le lien partagé prime sur l'Habillage enregistré", async ({ page }) => {
  await page.goto("/");
  await habillageButton(page, "Portfolio").click();
  await expectPortfolio(page);

  await page.goto("/?habillage=api");
  await expect(request(page).getByTestId("curl-command")).toBeVisible();
  expect(await storedHabillage(page)).toBe("portfolio");
});

test("en Portfolio, une Route sans Rendu Humain ramène au profil", async ({
  page,
}) => {
  await page.goto("/?route=/openapi.json&habillage=portfolio");
  await expect(
    preview(page).getByRole("heading", {
      level: 1,
      name: "Alexandra Masvidal",
    }),
  ).toBeVisible();
  await expect(page).toHaveURL(/route=%2Fprofile/);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, Habillage Portfolio, thème ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/?route=/projects&habillage=portfolio");
    await expectPortfolio(page);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });
}
