import { expect, test } from "@playwright/test";

test("le Profil ouvre le CV complet, qui réunit toutes les sections", async ({
  page,
}) => {
  await page.goto("/");
  const preview = page.getByRole("main", { name: "Aperçu" });

  await preview
    .getByRole("button", { name: "Imprimer / enregistrer en PDF" })
    .click();

  await expect(
    page.getByRole("navigation", { name: "Routes" }).getByRole("button", {
      name: /^GET \/resume CV complet/,
    }),
  ).toHaveAttribute("aria-current", "page");
  const article = preview.getByRole("article");
  await expect(
    article.getByRole("heading", { level: 1, name: "Alexandra Masvidal" }),
  ).toBeVisible();
  await expect(article.getByRole("heading", { level: 2 })).toHaveText([
    "Expérience",
    "Avant le code",
    "Compétences",
    "Projets",
    "Formation",
  ]);
});

test("à l'impression, seul le CV reste, en clair", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page
    .getByRole("main", { name: "Aperçu" })
    .getByRole("button", { name: "Imprimer / enregistrer en PDF" })
    .click();
  const article = page
    .getByRole("main", { name: "Aperçu" })
    .getByRole("article");
  await expect(
    article.getByRole("heading", { level: 2 }).first(),
  ).toBeVisible();

  await page.emulateMedia({ media: "print" });

  await expect(page.getByRole("navigation", { name: "Routes" })).toBeHidden();
  await expect(page.getByRole("region", { name: "Requête" })).toBeHidden();
  await expect(page.getByRole("group", { name: "Rendu" })).toBeHidden();
  await expect(page.getByRole("link", { name: "Voir le code" })).toBeHidden();
  await expect(
    article.getByRole("button", { name: "Imprimer / enregistrer en PDF" }),
  ).toBeHidden();
  await expect(article).toBeVisible();
  const background = await page.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  expect(background).toBe("rgb(255, 255, 255)");
});
