import { expect, type Page, test } from "@playwright/test";

const preview = (page: Page) => page.getByRole("main", { name: "Aperçu" });
const renduButton = (page: Page, name: string) =>
  page.getByRole("group", { name: "Rendu" }).getByRole("button", { name });

test("un lien partagé ouvre exactement la même vue", async ({ page }) => {
  await page.goto("/?route=/experiences&domain=legal&rendu=humain");

  await expect(
    preview(page).getByRole("region", { name: "Juridique" }),
  ).toContainText("DGFIP");
  await expect(
    page.getByRole("region", { name: "Requête" }).getByTestId("curl-command"),
  ).toContainText("/api/v1/experiences?domain=legal");
  await expect(
    page
      .getByRole("group", { name: /domain/ })
      .getByRole("radio", { name: "legal" }),
  ).toBeChecked();
});

test("une Route avec paramètre de chemin se partage aussi", async ({
  page,
}) => {
  await page.goto("/?route=/projects/suivi-maraudes&rendu=json");

  await expect(renduButton(page, "JSON")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(preview(page)).toContainText('"id": "suivi-maraudes"');
  await expect(page.getByRole("textbox", { name: /^id/ })).toHaveValue(
    "suivi-maraudes",
  );
});

test("l'URL suit les actions du visiteur, et Précédent / Suivant les rejouent", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    preview(page).getByRole("heading", {
      level: 1,
      name: "Alexandra Masvidal",
    }),
  ).toBeVisible();

  await page
    .getByRole("navigation", { name: "Routes" })
    .getByRole("button", { name: /^GET \/skills Comp/ })
    .click();
  await expect(page).toHaveURL(/\?route=%2Fskills&rendu=humain$/);

  await renduButton(page, "YAML").click();
  await expect(page).toHaveURL(/\?route=%2Fskills&rendu=yaml$/);

  await page.goBack();
  await expect(renduButton(page, "Humain")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    preview(page).getByRole("heading", { level: 1, name: "Compétences" }),
  ).toBeVisible();

  await page.goBack();
  await expect(
    preview(page).getByRole("heading", {
      level: 1,
      name: "Alexandra Masvidal",
    }),
  ).toBeVisible();

  await page.goForward();
  await expect(
    preview(page).getByRole("heading", { level: 1, name: "Compétences" }),
  ).toBeVisible();
});

test("l'URL prime sur le Rendu mémorisé", async ({ page }) => {
  await page.goto("/");
  await renduButton(page, "YAML").click();
  await expect(renduButton(page, "YAML")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.goto("/?route=/profile&rendu=humain");

  await expect(renduButton(page, "Humain")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("une Route ou un Rendu invalides ramènent à la vue par défaut", async ({
  page,
}) => {
  await page.goto("/?route=/hobbies&rendu=pdf");

  await expect(
    preview(page).getByRole("heading", {
      level: 1,
      name: "Alexandra Masvidal",
    }),
  ).toBeVisible();
  await expect(renduButton(page, "Humain")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("la mesure d'audience reçoit la Route consultée et le Rendu choisi", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const events: unknown[] = [];
    Object.assign(window, {
      umamiEvents: events,
      umami: {
        track: (name: string, data: unknown) => events.push({ name, data }),
      },
    });
  });
  await page.goto("/");

  await page
    .getByRole("navigation", { name: "Routes" })
    .getByRole("button", { name: /^GET \/education/ })
    .click();
  await renduButton(page, "JSON").click();

  const events = await page.evaluate(
    () => (window as unknown as { umamiEvents: unknown[] }).umamiEvents,
  );
  expect(events).toEqual([
    { name: "Route consultée", data: { route: "/education" } },
    { name: "Rendu choisi", data: { rendu: "JSON" } },
  ]);
});
