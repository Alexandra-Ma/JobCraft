import { expect, type Page, test } from "@playwright/test";

const renduButton = (page: Page, name: string) =>
  page.getByRole("group", { name: "Rendu" }).getByRole("button", { name });

test("passer en YAML redemande la ressource à l'API au format YAML", async ({
  page,
}) => {
  await page.goto("/");
  const preview = page.getByRole("main", { name: "Aperçu" });
  const request = page.getByRole("region", { name: "Requête" });
  await expect(preview.getByRole("heading", { level: 1 })).toBeVisible();

  const yamlCall = page.waitForRequest(
    (req) =>
      req.url().endsWith("/api/v1/profile") &&
      req.headers().accept === "application/yaml",
  );
  await renduButton(page, "YAML").click();
  await yamlCall;

  await expect(renduButton(page, "YAML")).toHaveAttribute(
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

test("le Rendu choisi est conservé d'une Route à l'autre et au retour sur le site", async ({
  page,
}) => {
  await page.goto("/");
  await renduButton(page, "JSON").click();
  await expect(page.getByRole("main", { name: "Aperçu" })).toContainText(
    '"name": "Alexandra Masvidal"',
  );

  await page
    .getByRole("navigation", { name: "Routes" })
    .getByRole("button", { name: /^GET \/skills Comp/ })
    .click();
  await expect(renduButton(page, "JSON")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Sans Rendu dans l'URL, le Rendu mémorisé s'applique au retour sur le site.
  await page.goto("/");
  await expect(renduButton(page, "JSON")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("main", { name: "Aperçu" })).toContainText(
    '"name": "Alexandra Masvidal"',
  );
});

test("une erreur s'affiche en Rendu Humain avec son statut et la réponse brute", async ({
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
  const preview = page.getByRole("main", { name: "Aperçu" });
  await expect(
    preview.getByRole("heading", { level: 1, name: "Ressource introuvable" }),
  ).toBeVisible();
  await expect(preview).toContainText("Profil indisponible.");
  await expect(preview).toContainText('"instance": "/api/v1/profile"');
});

test("une Route sans Rendu Humain ni YAML n'en propose pas", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("group", { name: "Rendu" }).getByRole("button"),
  ).toHaveText(["JSON", "YAML", "Humain"]);

  await page
    .getByRole("navigation", { name: "Routes" })
    .getByRole("button", { name: /\/openapi\.json/ })
    .click();

  await expect(page.getByRole("group", { name: "Rendu" })).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Requête" }).getByTestId("curl-command"),
  ).toContainText('Accept: application/json"');
  await expect(page.getByRole("main", { name: "Aperçu" })).toContainText(
    '"openapi": "3.1.0"',
  );

  // De retour sur une Route qui le propose, le Rendu Humain choisi revient.
  await page
    .getByRole("navigation", { name: "Routes" })
    .getByRole("button", { name: /^GET \/profile/ })
    .click();
  await expect(renduButton(page, "Humain")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
