import { expect, test } from "@playwright/test";

test("changer un paramètre relance l'appel et met à jour la commande curl", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Routes" })
    .getByRole("button", { name: /^GET \/skills Comp/ })
    .click();
  const preview = page.getByRole("main", { name: "Aperçu" });
  await expect(
    preview.getByRole("heading", { level: 1, name: "Compétences" }),
  ).toBeVisible();

  const call = page.waitForRequest((req) =>
    req.url().endsWith("/api/v1/skills?category=language"),
  );
  const category = page.getByRole("group", { name: /category/ });
  // Le bouton radio natif est masqué visuellement : on clique sur son libellé, comme un visiteur.
  await category.getByText("language", { exact: true }).click();
  await call;
  await expect(category.getByRole("radio", { name: "language" })).toBeChecked();

  await expect(
    page.getByRole("region", { name: "Requête" }).getByTestId("curl-command"),
  ).toHaveText(
    /^curl -H "Accept: application\/json" "http:\/\/localhost:\d+\/api\/v1\/skills\?category=language"$/,
  );
  await expect(
    preview.getByRole("article").getByRole("heading", { level: 2 }),
  ).toHaveText(["Langues"]);
  await expect(preview).toContainText("Anglais");
});

test("une Compétence s'ouvre depuis la liste, et un identifiant inconnu renvoie une 404", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Routes" })
    .getByRole("button", { name: /^GET \/skills Comp/ })
    .click();
  await page.getByRole("button", { name: /Espagnol/ }).click();

  const preview = page.getByRole("main", { name: "Aperçu" });
  await expect(
    preview.getByRole("heading", { level: 1, name: "Espagnol" }),
  ).toBeVisible();
  await expect(preview).toContainText("Niveau B2");
  const idField = page.getByRole("textbox", { name: /^id/ });
  await expect(idField).toHaveValue("spanish");

  await idField.fill("cobol");

  const request = page.getByRole("region", { name: "Requête" });
  await expect(request.getByTestId("response-status")).toHaveText(
    "404 Not Found",
  );
  await expect(request.getByTestId("curl-command")).toContainText(
    "/api/v1/skills/cobol",
  );
  await expect(
    preview.getByRole("heading", { level: 1, name: "Ressource introuvable" }),
  ).toBeVisible();
});
