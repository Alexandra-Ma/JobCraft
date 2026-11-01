import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

/** Saves an Annonce pasted, analysed by the demo provider, and opens its page. */
async function addAnnonce(page: Page, job: string) {
  await page.goto("/admin/annonces/nouvelle");
  const form = page.getByRole("form", { name: "Annonce" });
  await form
    .getByLabel("Texte de l'Annonce")
    .fill(`${job}\nEntreprise : Statuts & Cie`);
  await form.getByRole("button", { name: "Analyser l'Annonce" }).click();
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
  await expect(page).toHaveURL(/\/admin\/annonces\/\d+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: job }),
  ).toBeVisible();
}

const statusForm = (page: Page) =>
  page.getByRole("form", { name: "Statut de l'Annonce" });

const toast = (page: Page, text: string) =>
  page.getByRole("status").filter({ hasText: text });

test("set an Annonce aside, take it back, then declare it expired after confirming", async ({
  page,
}) => {
  // New at each run, retries included: the database outlives a retry.
  const job = `Dev à trier ${Date.now().toString(36)}`;
  await logIn(page);
  await addAnnonce(page, job);
  const main = page.getByRole("main");

  await statusForm(page).getByRole("button", { name: "Écarter" }).click();
  await expect(toast(page, "Annonce écartée")).toBeVisible();
  await expect(
    main.getByText("écartée", { exact: true }).first(),
  ).toBeVisible();

  await statusForm(page).getByRole("button", { name: "Reprendre" }).click();
  await expect(toast(page, "Annonce reprise")).toBeVisible();

  // Final: a dialog first, and cancelling changes nothing.
  await statusForm(page).getByRole("button", { name: "Expirée…" }).click();
  const dialog = page.getByRole("dialog", {
    name: "Déclarer cette Annonce expirée ?",
  });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Annuler" }).click();
  await expect(dialog).toBeHidden();
  await statusForm(page).getByRole("button", { name: "Expirée…" }).click();
  await dialog.getByRole("button", { name: "Expirée", exact: true }).click();
  await expect(toast(page, "Annonce déclarée expirée")).toBeVisible();
  await expect(statusForm(page)).toBeHidden();
  await expect(main.getByText("Expirée : c'est définitif.")).toBeVisible();

  // Gone from the table by default, back with its filter.
  await page.goto("/admin/annonces");
  const table = page.getByRole("table", { name: "Les Annonces" });
  await expect(table.getByRole("link", { name: new RegExp(job) })).toHaveCount(
    0,
  );
  await page
    .getByRole("navigation", { name: "Filtrer par badge" })
    .getByRole("link", { name: /^expirée/ })
    .click();
  await expect(
    table.getByRole("link", { name: new RegExp(job) }),
  ).toBeVisible();
});

test("delete an Annonce typed by mistake, after confirming", async ({
  page,
}) => {
  const job = `Dev en double ${Date.now().toString(36)}`;
  await logIn(page);
  await addAnnonce(page, job);

  await page.getByRole("button", { name: "Supprimer cette Annonce" }).click();
  await page
    .getByRole("dialog", { name: "Supprimer cette Annonce ?" })
    .getByRole("button", { name: "Supprimer", exact: true })
    .click();

  await expect(page).toHaveURL(/\/admin\/annonces$/);
  await expect(toast(page, "Suppression effectuée")).toBeVisible();
  await expect(
    page.getByRole("region", { name: /^Annonces/ }).getByRole("link", {
      name: new RegExp(job),
    }),
  ).toBeHidden();
});

test("the home page counts the Annonces to deal with and lists them, filtered", async ({
  page,
}) => {
  const job = `Dev de l'accueil ${Date.now().toString(36)}`;
  await logIn(page);
  await addAnnonce(page, job);

  await page.goto("/admin");
  const card = page.getByRole("region", { name: "Annonces à traiter" });
  await card.getByRole("link", { name: /Annonces? à traiter/ }).click();

  await expect(page).toHaveURL(/\/admin\/annonces\?badge=/);
  await expect(
    page
      .getByRole("navigation", { name: "Filtrer par badge" })
      .getByRole("link", { name: /^à traiter/ }),
  ).toHaveAttribute("aria-current", "true");
  await expect(
    page
      .getByRole("table", { name: "Les Annonces" })
      .getByRole("link", { name: new RegExp(job) }),
  ).toBeVisible();
});

test("on a 320 px phone, the status buttons and their dialog fit the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await addAnnonce(page, `Dev 320 ${Date.now().toString(36)}`);

  await statusForm(page).getByRole("button", { name: "Non retenue…" }).click();
  await expect(
    page.getByRole("dialog", { name: "Déclarer cette Annonce non retenue ?" }),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, the status of an Annonce and its dialog (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await addAnnonce(
      page,
      `Dev axe statut ${colorScheme} ${Date.now().toString(36)}`,
    );
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );
    const analyze = () =>
      new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();

    expect((await analyze()).violations).toEqual([]);
    await statusForm(page)
      .getByRole("button", { name: "Non retenue…" })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect((await analyze()).violations).toEqual([]);
  });
}
