import { expect, test } from "@playwright/test";

test("passer en YAML redemande la ressource à l'API au format YAML", async ({
  page,
}) => {
  await page.goto("/");
  const preview = page.getByRole("main", { name: "Aperçu" });
  const request = page.getByRole("region", { name: "Requête" });
  await expect(preview).toContainText('"name": "Alexandra Masvidal"');

  const yamlCall = page.waitForRequest(
    (req) =>
      req.url().endsWith("/api/v1/profile") &&
      req.headers().accept === "application/yaml",
  );
  await page
    .getByRole("group", { name: "Rendu" })
    .getByRole("button", { name: "YAML" })
    .click();
  await yamlCall;

  await expect(page.getByRole("button", { name: "YAML" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(request.getByTestId("response-content-type")).toContainText(
    "application/yaml",
  );
  await expect(request.getByTestId("curl-command")).toContainText(
    'curl -H "Accept: application/yaml"',
  );
  await expect(preview).toContainText("name: Alexandra Masvidal");
});

test("une réponse en erreur s'affiche avec son statut et son corps problem+json", async ({
  page,
}) => {
  await page.route("**/api/v1/profile", (route) =>
    route.fulfill({
      status: 404,
      contentType: "application/problem+json",
      body: JSON.stringify({
        type: "https://alexandra.mv-dev.com/problems/not-found",
        title: "Ressource introuvable",
        status: 404,
        detail: "Profil indisponible.",
        instance: "/api/v1/profile",
      }),
    }),
  );

  await page.goto("/");

  const request = page.getByRole("region", { name: "Requête" });
  await expect(request.getByTestId("response-status")).toHaveText(
    "404 Not Found",
  );
  await expect(request.getByTestId("response-content-type")).toHaveText(
    "application/problem+json",
  );
  await expect(page.getByRole("main", { name: "Aperçu" })).toContainText(
    '"title": "Ressource introuvable"',
  );
});
