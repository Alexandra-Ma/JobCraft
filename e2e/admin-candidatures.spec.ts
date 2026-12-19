import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const nav = (page: Page) =>
  page.getByRole("navigation", { name: "Navigation du Backoffice" });

/** Saves an Annonce pasted, on its own (ticket 02): its page, to be dealt with. */
async function saveAnnonce(page: Page, job: string, company: string) {
  await page.goto("/admin/annonces/nouvelle");
  const form = page.getByRole("form", { name: "Annonce" });
  await form
    .getByLabel("Texte de l'Annonce")
    .fill(`${job}\nEntreprise : ${company}\nCompétences : React`);
  await form.getByRole("button", { name: "Analyser l'Annonce" }).click();
  await expect(form.getByLabel("Poste", { exact: true })).toHaveValue(job);
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
  await expect(page).toHaveURL(/\/admin\/annonces\/\d+$/);
  return new URL(page.url()).pathname;
}

test("from an Annonce to a Candidature sent with its CV, frozen on the way, then its page", async ({
  page,
}) => {
  // New at each run, retries included: the database outlives a retry.
  const job = `Dev Clojure ${Date.now().toString(36)}`;
  await logIn(page);
  const annonce = await saveAnnonce(page, job, "Hooli");
  await page
    .getByRole("region", { name: "CV", exact: true })
    .getByRole("button", { name: "Générer un CV" })
    .click();
  // Its own report, not a toast: another test's CV may be done first.
  await expect(page.getByRole("region", { name: "Rapport" })).toBeVisible();
  await page.goto(annonce);

  const form = page.getByRole("form", { name: "Créer la Candidature" });
  await expect(form.getByLabel("CV", { exact: true })).toHaveValue(/\d+/);
  await form.getByLabel("Envoyée").check();
  await form.getByLabel("Date d'envoi").fill("2026-10-29");
  await form
    .getByRole("button", { name: "Figer, marquer envoyée et ouvrir" })
    .click();

  await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);
  await expect(
    page.getByRole("status").filter({ hasText: "Création effectuée" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: `${job} · Hooli` }),
  ).toBeVisible();
  const main = page.getByRole("main");
  await expect(main).toContainText("envoyée");
  await expect(main).toContainText("29 octobre 2026");
  const sent = page.getByRole("region", { name: "CV", exact: true });
  await expect(sent.getByRole("link", { name: /figé/ })).toBeVisible();
  // The CV as it left, beside: its PDF shown, its files named after the company.
  const preview = page.getByRole("complementary", { name: "Aperçu du CV" });
  await expect(preview.locator("iframe")).toHaveAttribute(
    "src",
    /\/admin\/cv-fichiers\/\d+\/pdf\?candidature=\d+&apercu$/,
  );
  await expect(
    preview.getByRole("link", { name: "Ouvrir le PDF dans un onglet" }),
  ).toBeVisible();
  for (const format of ["PDF", "DOCX"]) {
    const download = page.waitForEvent("download");
    await preview
      .getByRole("link", { name: `Télécharger le ${format}` })
      .click();
    expect((await download).suggestedFilename()).toMatch(
      new RegExp(`^[A-Za-z_]+_CV_Hooli\\.${format.toLowerCase()}$`),
    );
  }
  // No link on this Annonce: nothing to open.
  await expect(page.getByRole("link", { name: "Voir l'offre" })).toHaveCount(0);
  const journal = page.getByRole("region", { name: "Journal" });
  await expect(journal).toContainText("Candidature créée");
  await expect(journal).toContainText("Statut : envoyée");

  // In the table of the Candidatures, and its Annonce is « retenue », with a link back.
  const fiche = page.url();
  await page.goto("/admin/candidatures");
  await expect(
    page
      .getByRole("table", { name: "Les Candidatures" })
      .getByRole("link", { name: new RegExp(job) }),
  ).toBeVisible();
  await page.goto(fiche);
  await page
    .getByRole("region", { name: "Annonce", exact: true })
    .getByRole("link", { name: job })
    .click();
  await expect(page).toHaveURL(new RegExp(`${annonce}$`));
  await expect(page.getByRole("main")).toContainText("Retenue");
  await expect(
    page.getByRole("form", { name: "Créer la Candidature" }),
  ).toBeHidden();
});

test("a Candidature to send keeps its draft CV, which can no longer be deleted", async ({
  page,
}) => {
  const job = `Dev OCaml ${Date.now().toString(36)}`;
  await logIn(page);
  const annonce = await saveAnnonce(page, job, "Pied Piper");
  await page
    .getByRole("region", { name: "CV", exact: true })
    .getByRole("button", { name: "Générer un CV" })
    .click();
  // Its own report, not a toast: another test's CV may be done first.
  await expect(page.getByRole("region", { name: "Rapport" })).toBeVisible();
  const cv = page.url();
  await page.goto(annonce);
  await page
    .getByRole("form", { name: "Créer la Candidature" })
    .getByRole("button", { name: "Retenir et ouvrir" })
    .click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);
  await expect(page.getByRole("main")).toContainText("à envoyer");

  await page.goto(cv);
  await page.getByRole("button", { name: "Supprimer ce CV" }).click();
  const blocked = page.getByRole("dialog", { name: "Suppression impossible" });
  await expect(
    blocked.getByRole("link", { name: `Candidature : ${job} · Pied Piper` }),
  ).toBeVisible();
});

test("an Annonce set aside gets its Candidature: told first, then « retenue »", async ({
  page,
}) => {
  await logIn(page);
  await saveAnnonce(page, `Dev Zig ${Date.now().toString(36)}`, "Kramerica");
  await page.getByRole("button", { name: "Écarter…" }).click();
  await page
    .getByRole("dialog", { name: "Écarter cette Annonce ?" })
    .getByRole("button", { name: "Écarter", exact: true })
    .click();
  await expect(page.getByRole("main")).toContainText("écartée");

  const form = page.getByRole("form", { name: "Créer la Candidature" });
  await expect(form).toContainText("Cette Annonce est écartée");
  await form.getByRole("button", { name: "Retenir et ouvrir" }).click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);
  await page
    .getByRole("region", { name: "Annonce", exact: true })
    .getByRole("link")
    .click();
  await expect(page.getByRole("main")).toContainText("Retenue");
});

test("« Retenir » keeps the Annonce open, to go on sorting; its Candidature is one link away", async ({
  page,
}) => {
  const job = `Dev Roc ${Date.now().toString(36)}`;
  await logIn(page);
  const annonce = await saveAnnonce(page, job, "Soylent");
  const form = page.getByRole("form", { name: "Créer la Candidature" });
  await expect(
    form.getByRole("button", { name: "Retenir et ouvrir" }),
  ).toBeVisible();

  await form.getByRole("button", { name: "Retenir", exact: true }).click();

  await expect(
    page
      .getByRole("status")
      .filter({ hasText: `Candidature créée : « ${job} · Soylent ».` }),
  ).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${annonce}$`));
  await expect(form).toHaveCount(0);
  await expect(page.getByRole("main")).toContainText("retenue");
  await expect(
    page.getByRole("link", { name: /Sa Candidature/ }),
  ).toBeVisible();

  // On a phone, the two buttons of another Annonce fit.
  await saveAnnonce(page, `${job} bis`, "Soylent");
  await page.setViewportSize({ width: 320, height: 640 });
  await expect(
    form.getByRole("button", { name: "Retenir", exact: true }),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("a Candidature opens its offer online, and says when it has no CV", async ({
  page,
}) => {
  const job = `Dev Zig ${Date.now().toString(36)}`;
  const link = `https://example.com/offres/${Date.now().toString(36)}`;
  await logIn(page);
  await saveAnnonce(page, job, "Vandelay");
  await page.getByLabel("Lien de l'offre (facultatif)").fill(link);
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Enregistré" }),
  ).toBeVisible();
  const form = page.getByRole("form", { name: "Créer la Candidature" });
  await form.getByRole("button", { name: "Retenir et ouvrir" }).click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);

  const offer = page.getByRole("link", { name: "Voir l'offre" });
  await expect(offer).toHaveAttribute("href", link);
  await expect(offer).toHaveAttribute("target", "_blank");
  await expect(
    page.getByRole("complementary", { name: "Aperçu du CV" }),
  ).toContainText("Aucun CV pour l'instant.");

  // On a phone, nothing overflows, the offer's button included.
  await page.setViewportSize({ width: 320, height: 640 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("on a 320 px phone, the Liste stays under the Candidatures tab, and fits the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await page.goto("/admin/candidatures");
  await expect(
    nav(page).getByRole("link", { name: "Candidatures" }),
  ).toHaveAttribute("aria-current", "page");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, a Candidature and the form on its Annonce (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    const annonce = await saveAnnonce(
      page,
      `Dev axe ${colorScheme} ${Date.now().toString(36)}`,
      "Globex",
    );
    await expect(
      page.getByRole("form", { name: "Créer la Candidature" }),
    ).toBeVisible();
    const axe = () =>
      new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
    expect((await axe()).violations).toEqual([]);

    await page
      .getByRole("form", { name: "Créer la Candidature" })
      .getByRole("button", { name: "Retenir et ouvrir" })
      .click();
    await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );
    expect((await axe()).violations).toEqual([]);
    expect(annonce).toBeTruthy();
  });
}

test("the table of the Candidatures: sorted by a heading, searched, a row to its page", async ({
  page,
}) => {
  const job = `Dev Haskell ${Date.now().toString(36)}`;
  await logIn(page);
  await saveAnnonce(page, job, "Initrode");
  await page
    .getByRole("form", { name: "Créer la Candidature" })
    .getByRole("button", { name: "Retenir et ouvrir" })
    .click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);
  const fiche = new URL(page.url()).pathname;

  await page.goto("/admin/candidatures");
  const table = page.getByRole("table", { name: "Les Candidatures" });
  await expect(
    table.getByRole("columnheader", { name: /Dernière action/ }),
  ).toHaveAttribute("aria-sort", "descending");
  await table.getByRole("link", { name: /^Créée le/ }).click();
  await expect(page).toHaveURL(/sort=created&order=desc/);
  await expect(
    table.getByRole("columnheader", { name: /Créée le/ }),
  ).toHaveAttribute("aria-sort", "descending");
  await table.getByRole("link", { name: /^Créée le/ }).click();
  await expect(page).toHaveURL(/sort=created&order=asc/);

  await page
    .getByRole("searchbox", { name: "Rechercher une Candidature" })
    .fill(job);
  await page.getByRole("button", { name: "Filtrer" }).click();
  await expect(page).toHaveURL(/q=Dev\+Haskell/);
  await expect(page).toHaveURL(/sort=created/);
  await expect(table.getByRole("row")).toHaveCount(2);

  await table.getByRole("link", { name: new RegExp(job) }).click();
  await expect(page).toHaveURL(new RegExp(`${fiche}$`));
  // A page of its own: no list beside it, a way back.
  await expect(page.getByRole("table")).toHaveCount(0);
  await page
    .getByRole("link", { name: "Candidatures", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/admin\/candidatures$/);
});

test("on a 320 px phone, the table of the Candidatures shows a block a row, and fits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await saveAnnonce(page, `Dev Lua ${Date.now().toString(36)}`, "Hooli");
  await page
    .getByRole("form", { name: "Créer la Candidature" })
    .getByRole("button", { name: "Retenir et ouvrir" })
    .click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);

  await page.goto("/admin/candidatures");
  await expect(page.getByRole("table")).toBeHidden();
  const rows = page.getByRole("list", { name: "Les Candidatures" });
  await expect(rows.getByRole("listitem").first()).toContainText("Statut");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, the table of the Candidatures (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await page.goto("/admin/candidatures");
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
