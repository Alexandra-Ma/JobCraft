import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const nav = (page: Page) =>
  page.getByRole("navigation", { name: "Navigation du Backoffice" });

/** Adds an Annonce pasted, analysed by the demo provider: the form at its review step. */
async function analyze(page: Page, text: string) {
  await page.goto("/admin/annonces/nouvelle");
  const form = page.getByRole("form", { name: "Annonce" });
  await form.getByLabel("Texte de l'Annonce").fill(text);
  await form.getByRole("button", { name: "Analyser l'Annonce" }).click();
  await expect(form.getByLabel("Poste", { exact: true })).toBeVisible();
  return form;
}

test("CV, then the Candidatures, then the Corpus: the order of the sidebar", async ({
  page,
}) => {
  await logIn(page);

  const links = await nav(page).getByRole("link").allTextContents();
  const at = (name: string) =>
    links.findIndex((label) => label.startsWith(name));
  expect(at("Accueil")).toBeLessThan(at("CV"));
  expect(at("CV")).toBeLessThan(at("Annonces"));
  expect(at("Annonces")).toBeLessThan(at("Profil et Contact"));
  expect(links.some((label) => label.startsWith("Nouveau CV"))).toBe(false);
});

test("add an Annonce without generating: to be dealt with, its job corrected, its text kept", async ({
  page,
}) => {
  // New at each run, retries included: the database outlives a retry.
  const job = `Développeuse Svelte ${Date.now().toString(36)}`;
  await logIn(page);
  await nav(page)
    .getByRole("link", { name: /^Annonces/ })
    .click();
  await page.getByRole("link", { name: "Ajouter une Annonce" }).click();
  await expect(page).toHaveURL(/\/admin\/annonces\/nouvelle$/);
  const form = await analyze(
    page,
    "Dev Svelte H/F\nEntreprise : Qonto\nCompétences : Svelte, TypeScript\nTélétravail partiel.",
  );
  await form.getByLabel("Poste", { exact: true }).fill(job);
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();

  await expect(page).toHaveURL(/\/admin\/annonces\/\d+$/);
  await expect(
    page.getByRole("status").filter({ hasText: "Création effectuée" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: job }),
  ).toBeVisible();
  await expect(page.getByRole("main")).toContainText("à traiter");
  await expect(
    page.getByRole("region", { name: "Texte de l'Annonce" }),
  ).toContainText("Télétravail partiel.");

  // Its job corrected: the list follows.
  await page.getByLabel("Poste", { exact: true }).fill(`${job} (corrigé)`);
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Enregistré." }),
  ).toBeVisible();
  const list = page.getByRole("region", { name: /^Annonces/ });
  await expect(
    list.getByRole("link", { name: new RegExp(`${job} \\(corrigé\\)`) }),
  ).toBeVisible();
});

test("a link already saved opens its Annonce; the same offer elsewhere is told on its page", async ({
  page,
}) => {
  const suffix = Date.now().toString(36);
  const link = `https://jobs-${suffix}.example/offre/1`;
  await logIn(page);
  let form = await analyze(page, `Dev Go ${suffix}\nEntreprise : Alan`);
  await form.getByLabel("Lien de l'offre (facultatif)").fill(link);
  await form
    .getByRole("combobox", { name: "Plateforme (facultatif)" })
    .fill("LinkedIn");
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
  await expect(page).toHaveURL(/\/admin\/annonces\/\d+$/);
  const first = page.url();

  // The same link: the Annonce saved opens.
  form = await analyze(page, `Dev Go ${suffix}\nEntreprise : Alan`);
  await form
    .getByLabel("Lien de l'offre (facultatif)")
    .fill(`${link}#postuler`);
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "déjà enregistrée" }),
  ).toBeVisible();
  // Once told, the toast's parameter leaves the address.
  await expect(page).toHaveURL(first);

  // The same job on another Plateforme: a separate Annonce, its sister told.
  form = await analyze(page, `Dev Go ${suffix}\nEntreprise : Alan`);
  await form
    .getByRole("combobox", { name: "Plateforme (facultatif)" })
    .fill("Indeed");
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
  await expect(page).not.toHaveURL(first);
  const sisters = page.getByRole("complementary", {
    name: "Offre semblable sur une autre Plateforme",
  });
  await expect(
    sisters.getByRole("link", { name: /^LinkedIn/ }),
  ).toHaveAttribute("href", new URL(first).pathname);
});

test("the same job on the same Plateforme is told before saving anyway", async ({
  page,
}) => {
  const text = `Dev Rust ${Date.now().toString(36)}\nEntreprise : Mistral`;
  await logIn(page);
  let form = await analyze(page, text);
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
  await expect(page).toHaveURL(/\/admin\/annonces\/\d+$/);

  form = await analyze(page, text);
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
  const warning = page
    .getByRole("alert")
    .filter({ hasText: "déjà enregistrée" });
  await expect(warning).toBeVisible();
  await warning.getByRole("button", { name: "Enregistrer quand même" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Création effectuée" }),
  ).toBeVisible();
});

test("on a 320 px phone, the Candidatures tab leads to the Annonces, which fit the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await nav(page).getByRole("link", { name: "Candidatures" }).click();
  await expect(page).toHaveURL(/\/admin\/annonces$/);
  await expect(
    nav(page).getByRole("link", { name: "Candidatures" }),
  ).toHaveAttribute("aria-current", "page");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  // Every tab keeps its label within its width.
  for (const tab of await nav(page).getByRole("link").all()) {
    const fits = await tab.evaluate(
      (link) => link.scrollWidth <= link.clientWidth,
    );
    expect(fits, (await tab.textContent()) ?? "").toBe(true);
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, an Annonce and its list (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    const form = await analyze(
      page,
      `Dev axe ${colorScheme}\nEntreprise : Axa`,
    );
    await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
    await expect(page).toHaveURL(/\/admin\/annonces\/\d+$/);
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}
