import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

test("sur téléphone, les Routes passent dans un menu et l'Aperçu prend toute la largeur", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Routes" });
  const toggle = nav.getByRole("button", {
    name: /Ouvrir la liste des Routes/,
  });
  const list = nav.getByRole("list");
  const openapiRoute = list.getByRole("button", { name: /\/openapi\.json/ });

  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(list).toBeHidden();
  await expect(
    page.getByRole("heading", { level: 1, name: "Alexandra Masvidal" }),
  ).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await toggle.click();
  await expect(
    nav.getByRole("button", { name: /Fermer la liste des Routes/ }),
  ).toHaveAttribute("aria-expanded", "true");
  await openapiRoute.click();

  await expect(list).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(
    page.getByRole("region", { name: "Requête" }).getByTestId("curl-command"),
  ).toContainText("/api/v1/openapi.json");
});
