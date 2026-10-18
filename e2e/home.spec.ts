import { expect, test } from "@playwright/test";

test("à l'ouverture, le Profil s'affiche en Rendu Humain après un vrai appel à l'API", async ({
  page,
}) => {
  await page.goto("/");

  const routes = page.getByRole("navigation", { name: "Routes" });
  await expect(
    routes.getByRole("button", { name: /\/profile/ }),
  ).toHaveAttribute("aria-current", "page");

  await expect(
    page.getByRole("group", { name: "Rendu" }).getByRole("button", {
      name: "Humain",
    }),
  ).toHaveAttribute("aria-pressed", "true");

  const preview = page.getByRole("main", { name: "Aperçu" });
  await expect(
    preview.getByRole("heading", { level: 1, name: "Alexandra Masvidal" }),
  ).toBeVisible();
  await expect(preview).toContainText("Développeuse frontend");

  const request = page.getByRole("region", { name: "Requête" });
  await expect(request.getByTestId("curl-command")).toHaveText(
    /^curl -H "Accept: application\/json" http:\/\/localhost:\d+\/api\/v1\/profile$/,
  );
  await expect(request.getByTestId("response-status")).toHaveText("200 OK");
  await expect(request.getByTestId("response-duration")).toHaveText(/^\d+ ms$/);
  await expect(request.getByTestId("response-content-type")).toContainText(
    "application/json",
  );
});

test("la liste des Routes vient de la spec OpenAPI", async ({ page }) => {
  await page.goto("/");

  const routes = page.getByRole("navigation", { name: "Routes" });
  await expect(
    routes.getByRole("button", { name: /\/openapi\.json/ }),
  ).toBeVisible();
});

test("l'en-tête mène au code source", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("link", { name: "Voir le code" }),
  ).toHaveAttribute("href", /^https:\/\//);
});
