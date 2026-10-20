import { expect, type Page, test } from "@playwright/test";

async function open(page: Page, route: RegExp) {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Routes" })
    .getByRole("button", { name: route })
    .click();
  return page.getByRole("main", { name: "Aperçu" }).getByRole("article");
}

test("la Formation liste les diplômes, du plus récent au plus ancien", async ({
  page,
}) => {
  const article = await open(page, /^GET \/education Formation/);

  await expect(article.getByRole("heading", { level: 2 })).toHaveText([
    "Titre professionnel Développeur web et mobile",
    "Master de droit européen, international et comparé",
  ]);
  await expect(article).toContainText("L'IDEM · Le Soler");
  await expect(
    article.getByRole("img", {
      name: "Logo de l'Université Toulouse Capitole",
    }),
  ).toBeVisible();
});

test("le Contact propose d'écrire ou de copier l'adresse, sans téléphone", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const article = await open(page, /^GET \/contact Me contacter/);

  await expect(
    article.getByRole("link", { name: "Écrire un e-mail" }),
  ).toHaveAttribute("href", "mailto:contact@mv-dev.com");
  await article.getByRole("button", { name: "Copier l'adresse" }).click();
  await expect(article).toContainText("Adresse copiée");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "contact@mv-dev.com",
  );
  await expect(article.getByRole("link", { name: /GitLab/ })).toHaveAttribute(
    "href",
    /^https:\/\/gitlab\.com\//,
  );
  await expect(article).not.toContainText(/\d{2}[ .]\d{2}[ .]\d{2}/);
});

test("le Profil mène au Contact", async ({ page }) => {
  await page.goto("/");
  const preview = page.getByRole("main", { name: "Aperçu" });

  await preview.getByRole("button", { name: "Me contacter" }).click();

  await expect(
    preview.getByRole("heading", { level: 1, name: "Me contacter" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Routes" }).getByRole("button", {
      name: /^GET \/contact/,
    }),
  ).toHaveAttribute("aria-current", "page");
});
