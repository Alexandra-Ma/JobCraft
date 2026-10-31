import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const heading =
  "Type;Destinataire;Poste;Lien;Plateforme;Date de l'offre;Date d'envoi;Statut;Date du statut;Notes";

/** Chooses a CSV holding these lines, then asks for its preview. */
async function preview(page: Page, lines: string[]) {
  await page.goto("/admin/candidatures/importer");
  const form = page.getByRole("form", { name: "Fichier CSV" });
  await form.getByLabel("Fichier CSV").setInputFiles({
    name: "candidatures.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(`﻿${[heading, ...lines].join("\r\n")}\r\n`),
  });
  await form.getByRole("button", { name: "Voir l'aperçu" }).click();
  await expect(page.getByRole("heading", { name: /^Aperçu/ })).toBeVisible();
}

test("from Nouvelle Candidature, the template downloads with its French headings", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/candidatures/nouvelle");
  await page.getByRole("link", { name: "Importer un fichier CSV" }).click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/importer$/);

  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Télécharger le modèle" }).click();
  const file = await download;

  expect(file.suggestedFilename()).toBe("modele-candidatures.csv");
  const text = await readFile(await file.path(), "utf8");
  expect(text.replace(/^﻿/, "").trim()).toBe(heading);
});

test("import: the preview, then the Candidatures in the Liste with their dated history", async ({
  page,
}) => {
  // New at each run, retries included: the database outlives a retry.
  const company = `Initrode ${Date.now().toString(36)}`;
  await logIn(page);
  await preview(page, [
    `Spontanée;${company};Dev Elixir;;;;12/09/2026;relancée;20/09/2026;Relancé par mail`,
    `Annonce;${company};Lead Elixir;https://jobs.example/${company};Indeed;2026-09-01;2026-09-05;entretien;2026-09-15;`,
    `Spontanée;${company};Dev Elixir;;;;2026-09-12;envoyée;;`,
  ]);

  const apercu = page.getByRole("region", { name: /^Aperçu/ });
  await expect(apercu).toContainText("1 doublon ignoré");
  await expect(apercu).toContainText("2 Candidatures à importer");
  await page.getByRole("button", { name: "Importer 2 Candidatures" }).click();

  await expect(page).toHaveURL(/\/admin\/candidatures$/);
  await expect(
    page.getByRole("status").filter({ hasText: "2 Candidatures importées" }),
  ).toBeVisible();
  const list = page.getByRole("region", { name: /^Candidatures/ });
  await list
    .getByRole("link", { name: new RegExp(`Lead Elixir · ${company}`) })
    .click();
  await expect(page.getByRole("main")).toContainText("Texte non archivé");
  const journal = page.getByRole("region", { name: "Journal" });
  await expect(journal).toContainText("5 septembre 2026");
  await expect(journal).toContainText("15 septembre 2026");
});

test("a file with an error imports nothing, and says which line and why", async ({
  page,
}) => {
  await logIn(page);
  await preview(page, [
    "Transmission;;;;;;2026-10-01;envoyée;;",
    "Spontanée;Vandelay;Dev;;;;2026-10-02;envoyée;;",
  ]);

  // The toaster has its own alert regions: the one of the preview says the line.
  await expect(
    page.getByRole("alert").filter({ hasText: "Ligne 2" }),
  ).toContainText("Ligne 2, Destinataire : Le destinataire est obligatoire.");
  await expect(
    page.getByRole("button", { name: /^Importer \d/ }),
  ).toBeDisabled();
});

test("on a 320 px phone, the import and its preview fit the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await preview(page, [
    "Spontanée;Une entreprise au nom assez long;Développeuse frontend;;;;2026-10-02;envoyée;;",
  ]);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, the import and its preview (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await preview(page, [
      "Transmission;;;;;;2026-10-01;envoyée;;",
      "Spontanée;Kramerica;Dev;;;;2026-10-02;envoyée;;",
    ]);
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
