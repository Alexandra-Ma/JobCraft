import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "./fixtures";

// Le mot de passe du Backoffice des tests, dont le hash est dans `playwright.config.ts`.
const password = "mot-de-passe-e2e";

async function logIn(page: Page, attempt = password) {
  await page.goto("/admin/connexion");
  await page.getByLabel("Mot de passe").fill(attempt);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

test("une page du Backoffice renvoie vers la connexion sans session", async ({
  page,
}) => {
  await page.goto("/admin");

  await expect(page).toHaveURL(/\/admin\/connexion$/);
  await expect(page.getByLabel("Mot de passe")).toBeVisible();
});

test("un mauvais mot de passe est refusé", async ({ page }) => {
  await logIn(page, "pas-le-bon-mot-de-passe");

  await expect(page.getByText("Mot de passe incorrect.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/connexion$/);
});

test("Alexandra se connecte, reste connectée, puis se déconnecte", async ({
  page,
  context,
}) => {
  await logIn(page);

  await expect(page).toHaveURL(/\/admin$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Backoffice" }),
  ).toBeVisible();
  const [cookie] = await context.cookies();
  expect(cookie).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: "Strict",
    path: "/admin",
  });

  await page.reload();
  await expect(
    page.getByRole("button", { name: "Se déconnecter" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/\/admin\/connexion$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/connexion$/);
});

test("le Backoffice n'est pas indexé", async ({ page }) => {
  await page.goto("/admin/connexion");

  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex, nofollow",
  );
});

test("axe, page de connexion", async ({ page }) => {
  await logIn(page, "pas-le-bon-mot-de-passe");
  await expect(page.getByText("Mot de passe incorrect.")).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

  expect(results.violations).toEqual([]);
});
