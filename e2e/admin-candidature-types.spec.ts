import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const axe = (page: Page) =>
  new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

/** Drops a PDF made elsewhere (ticket 09 of the generator): its page. */
async function dropCv(page: Page, name: string) {
  await page.goto("/admin/cv/nouveau");
  await page.getByRole("button", { name: "Un fichier" }).click();
  const form = page.getByRole("form", { name: "Fichier" });
  await form.getByLabel("Fichier PDF").setInputFiles({
    name: "cv.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n% un CV fait ailleurs (e2e)\n%%EOF\n"),
  });
  await form.getByLabel("Nom du CV").fill(name);
  await form.getByRole("button", { name: "Déposer le CV" }).click();
  await expect(page).toHaveURL(/\/admin\/cv\/\d+$/);
}

test("a Transmission sent with a CV importé, from the CV's page", async ({
  page,
}) => {
  // New at each run, retries included: the database outlives a retry.
  const name = `CV Canva ${Date.now().toString(36)}`;
  await logIn(page);
  await dropCv(page, name);
  const cv = new URL(page.url()).pathname;

  await page
    .getByRole("region", { name: "Candidatures" })
    .getByRole("link", { name: "Créer une Candidature avec ce CV" })
    .click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/nouvelle\?cv=\d+$/);
  await page.getByRole("button", { name: "Transmission", exact: true }).click();
  const form = page.getByRole("form", { name: "Créer la Candidature" });
  await expect(form.getByLabel("CV", { exact: true })).toHaveValue(
    cv.split("/").at(-1) ?? "",
  );
  await form
    .getByLabel("Destinataire (organisme, cabinet, personne)")
    .fill("France Travail");
  await form.getByLabel("Envoyée").check();
  await form.getByLabel("Date d'envoi").fill("2026-10-30");
  await form.getByRole("button", { name: "Créer la Candidature" }).click();

  await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "France Travail" }),
  ).toBeVisible();
  const main = page.getByRole("main");
  await expect(main).toContainText("Transmission");
  await expect(main).toContainText("30 octobre 2026");
  await expect(
    page
      .getByRole("region", { name: "CV", exact: true })
      .getByRole("link", { name: new RegExp(name) }),
  ).toBeVisible();

  // The CV's page now lists it.
  await page.goto(cv);
  await expect(
    page
      .getByRole("region", { name: "Candidatures" })
      .getByRole("link", { name: /France Travail/ }),
  ).toBeVisible();
});

test("freeze a draft written for a Cible and create its Candidature spontanée", async ({
  page,
}) => {
  const job = `Dev Haskell ${Date.now().toString(36)}`;
  await logIn(page);
  await page.goto("/admin/cv/nouveau");
  await page.getByRole("button", { name: "Une Cible" }).click();
  const cible = page.getByRole("form", { name: "Cible" });
  await cible.getByLabel("Poste visé").fill(job);
  await cible.getByLabel("Entreprise (facultatif)").fill("Hooli");
  await cible.getByRole("button", { name: "Générer le CV" }).click();
  // Its own report, not a toast: another test's CV may be done first.
  await expect(page.getByRole("region", { name: "Rapport" })).toBeVisible();

  await page
    .getByRole("button", { name: "Figer et créer la Candidature" })
    .click();
  await page
    .getByRole("dialog", { name: "Figer ce CV ?" })
    .getByRole("button", { name: "Figer" })
    .click();

  await expect(page).toHaveURL(/\/admin\/candidatures\/nouvelle\?/);
  const form = page.getByRole("form", { name: "Créer la Candidature" });
  await expect(form.getByLabel("Entreprise")).toHaveValue("Hooli");
  await expect(form.getByLabel("Poste (facultatif)")).toHaveValue(job);
  await expect(form.getByLabel("Envoyée")).toBeChecked();
  await form.getByRole("button", { name: "Créer la Candidature" }).click();

  await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: `${job} · Hooli` }),
  ).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Candidature spontanée");
  await expect(
    page
      .getByRole("region", { name: "CV", exact: true })
      .getByRole("link", { name: /figé/ }),
  ).toBeVisible();
});

test("Nouvelle Candidature: « Une Annonce » lists those still to answer, and a spontaneous one needs its company", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/candidatures");
  await page.getByRole("link", { name: "Ajouter une Candidature" }).click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/nouvelle$/);
  await expect(
    page.getByRole("link", { name: "Ajouter une Annonce" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Spontanée", exact: true }).click();
  const form = page.getByRole("form", { name: "Créer la Candidature" });
  await form.getByRole("button", { name: "Créer la Candidature" }).click();
  await expect(form.getByLabel("Entreprise")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
});

test("on a 320 px phone, Nouvelle Candidature fits the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await page.goto("/admin/candidatures/nouvelle");
  await page.getByRole("button", { name: "Transmission", exact: true }).click();
  await expect(
    page.getByRole("form", { name: "Créer la Candidature" }),
  ).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, Nouvelle Candidature and a Transmission (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await page.goto("/admin/candidatures/nouvelle");
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );
    expect((await axe(page)).violations).toEqual([]);

    await page
      .getByRole("button", { name: "Transmission", exact: true })
      .click();
    const form = page.getByRole("form", { name: "Créer la Candidature" });
    await form
      .getByLabel("Destinataire (organisme, cabinet, personne)")
      .fill(`Cabinet ${colorScheme}`);
    await form.getByRole("button", { name: "Créer la Candidature" }).click();
    await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);
    expect((await axe(page)).violations).toEqual([]);
  });
}
