import { expect, test } from "@playwright/test";

test("à l'ouverture, l'Aperçu montre le vrai appel à /profile", async ({
  page,
}) => {
  await page.goto("/");

  const routes = page.getByRole("navigation", { name: "Routes" });
  await expect(
    routes.getByRole("button", { name: /\/profile/ }),
  ).toHaveAttribute("aria-current", "page");

  const request = page.getByRole("region", { name: "Requête" });
  await expect(request.getByTestId("curl-command")).toHaveText(
    /^curl -H "Accept: application\/json" http:\/\/localhost:\d+\/api\/v1\/profile$/,
  );
  await expect(request.getByTestId("response-status")).toHaveText("200 OK");
  await expect(request.getByTestId("response-duration")).toHaveText(/^\d+ ms$/);
  await expect(request.getByTestId("response-content-type")).toContainText(
    "application/json",
  );

  await expect(page.getByRole("main", { name: "Aperçu" })).toContainText(
    '"name": "Alexandra Masvidal"',
  );
});

test("la liste des Routes vient de la spec OpenAPI", async ({ page }) => {
  await page.goto("/");

  const routes = page.getByRole("navigation", { name: "Routes" });
  await expect(
    routes.getByRole("button", { name: /\/openapi\.json/ }),
  ).toBeVisible();
});
