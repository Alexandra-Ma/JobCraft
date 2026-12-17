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

test("add an Annonce without generating: to be dealt with, its job and its text corrected", async ({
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
  await expect(page.getByLabel("Texte de l'Annonce")).toHaveValue(
    /Télétravail partiel\.$/,
  );

  // Its text replaced by the whole offer (ADR 0015): kept after a reload.
  await page
    .getByLabel("Texte de l'Annonce")
    .fill("L'offre entière.\nSur deux lignes.");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Enregistré." }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Texte de l'Annonce")).toHaveValue(
    "L'offre entière.\nSur deux lignes.",
  );

  // Its job corrected: the list follows.
  await page.getByLabel("Poste", { exact: true }).fill(`${job} (corrigé)`);
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Enregistré." }),
  ).toBeVisible();
  await page.goto("/admin/annonces");
  await expect(
    page
      .getByRole("table", { name: "Les Annonces" })
      .getByRole("link", { name: new RegExp(`${job} \\(corrigé\\)`) }),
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
  await expect(sisters.getByRole("link", { name: /LinkedIn/ })).toHaveAttribute(
    "href",
    new URL(first).pathname,
  );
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

test("on a 320 px phone, the Annonces stay under the Candidatures tab, and fit the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await page.goto("/admin/annonces");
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
  test(`axe, an Annonce, then the table (${colorScheme})`, async ({ page }) => {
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
    const axe = () =>
      new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
    expect((await axe()).violations).toEqual([]);

    await page.goto("/admin/annonces");
    await expect(
      page.getByRole("table", { name: "Les Annonces" }),
    ).toBeVisible();
    expect((await axe()).violations).toEqual([]);
  });
}

/** Saves an Annonce pasted, on a Plateforme: its page. */
async function saveAnnonce(page: Page, job: string, plateforme: string) {
  const form = await analyze(page, `${job}\nEntreprise : Tableau & Cie`);
  await form
    .getByRole("combobox", { name: "Plateforme (facultatif)" })
    .fill(plateforme);
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
  await expect(page).toHaveURL(/\/admin\/annonces\/\d+$/);
  return new URL(page.url()).pathname;
}

test("the table of the Annonces: sorted by a heading, the dead ones on request, a row to its page", async ({
  page,
}) => {
  const suffix = Date.now().toString(36);
  const alive = `Dev Crystal ${suffix}`;
  const expired = `Dev Cobol ${suffix}`;
  await logIn(page);
  const fiche = await saveAnnonce(page, alive, `Jobs ${suffix}`);
  await saveAnnonce(page, expired, `Jobs ${suffix}`);
  await page.getByRole("button", { name: "Expirée…" }).click();
  await page
    .getByRole("dialog", { name: "Déclarer cette Annonce expirée ?" })
    .getByRole("button", { name: "Expirée" })
    .click();
  await expect(page.getByRole("main")).toContainText(
    "Expirée : c'est définitif.",
  );

  await page.goto(`/admin/annonces?q=${suffix}`);
  const table = page.getByRole("table", { name: "Les Annonces" });
  await expect(
    table.getByRole("columnheader", { name: /Ajoutée le/ }),
  ).toHaveAttribute("aria-sort", "descending");
  // « En cours » by default: the expired one waits for its filter.
  await expect(table.getByRole("link", { name: alive })).toBeVisible();
  await expect(table.getByRole("link", { name: expired })).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "Filtrer par badge" })
    .getByRole("link", { name: /^expirée/ })
    .click();
  await expect(page).toHaveURL(/badge=expir/);
  await expect(table.getByRole("link", { name: expired })).toBeVisible();

  await page.goto(`/admin/annonces?q=${suffix}`);
  await table.getByRole("link", { name: /^Annonce/ }).click();
  await expect(page).toHaveURL(/sort=title&order=desc/);
  await expect(page).toHaveURL(new RegExp(`q=${suffix}`));

  await table.getByRole("link", { name: alive }).click();
  // Its page keeps the list it comes from in its address.
  await expect(page).toHaveURL(
    new RegExp(`${fiche}\\?q=${suffix}&sort=title&order=desc$`),
  );
  // A page of its own: no list beside it, a way back to the list as it was.
  await expect(page.getByRole("table", { name: "Les Annonces" })).toHaveCount(
    0,
  );
  await page
    .getByRole("main")
    .getByRole("link", { name: "Annonces", exact: true })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/admin/annonces\\?q=${suffix}&sort=title&order=desc$`),
  );
});

test("from an Annonce to the next of the list as it was shown, even once set aside; on a 320 px phone too", async ({
  page,
}) => {
  const suffix = Date.now().toString(36);
  await logIn(page);
  for (const letter of ["A", "B", "C"]) {
    await saveAnnonce(page, `Dev Nav ${letter} ${suffix}`, `Jobs ${suffix}`);
  }
  const steps = page.getByRole("navigation", {
    name: "D'une Annonce à l'autre",
  });
  const title = (letter: string) =>
    page.getByRole("heading", {
      level: 1,
      name: `Dev Nav ${letter} ${suffix}`,
    });

  // The Annonces to deal with of this run, by their job.
  await page.goto(
    `/admin/annonces?q=${suffix}&badge=${encodeURIComponent("à traiter")}&sort=title&order=asc`,
  );
  await page
    .getByRole("table", { name: "Les Annonces" })
    .getByRole("link", { name: `Dev Nav A ${suffix}` })
    .click();
  await expect(title("A")).toBeVisible();
  // The first of the list: nothing before it.
  await expect(steps.getByRole("link", { name: "Précédente" })).toHaveCount(0);
  await expect(steps).toContainText("c'est la première de la liste");

  await steps.getByRole("link", { name: "Suivante" }).click();
  await expect(title("B")).toBeVisible();

  // Set aside, it leaves the filter; the next one is still the one that followed.
  await page.getByRole("button", { name: "Écarter…" }).click();
  await page
    .getByRole("dialog", { name: "Écarter cette Annonce ?" })
    .getByRole("button", { name: "Écarter", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Annonce écartée" }),
  ).toBeVisible();
  await steps.getByRole("link", { name: "Suivante" }).click();
  await expect(title("C")).toBeVisible();
  await expect(steps.getByRole("link", { name: "Suivante" })).toHaveCount(0);

  // Back, past the one set aside, which the list no longer shows.
  await steps.getByRole("link", { name: "Précédente" }).click();
  await expect(title("A")).toBeVisible();

  await page.setViewportSize({ width: 320, height: 640 });
  await expect(steps.getByRole("link", { name: "Suivante" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await page
    .getByRole("main")
    .getByRole("link", { name: "Annonces", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`/admin/annonces\\?.*q=${suffix}`));
  await expect(page).toHaveURL(/badge=/);
});

test("the statistics of the Annonces: added, by Plateforme, another period kept in the address", async ({
  page,
}) => {
  const suffix = Date.now().toString(36);
  const plateforme = `Board ${suffix}`;
  await logIn(page);
  await saveAnnonce(page, `Dev Nix ${suffix}`, plateforme);

  await page.goto("/admin/annonces?q=Nix");
  const band = page.getByRole("region", { name: "Statistiques" });
  await expect(band.getByText("Ajoutées", { exact: true })).toBeVisible();
  await expect(
    band.getByText("Taux de transformation", { exact: true }),
  ).toBeVisible();
  await expect(
    band
      .getByRole("table", { name: "Par Plateforme" })
      .getByRole("rowheader", { name: plateforme }),
  ).toBeVisible();
  await band
    .getByRole("navigation", { name: "Période des statistiques" })
    .getByRole("link", { name: "Ce trimestre" })
    .click();
  await expect(page).toHaveURL(/period=quarter/);
  await expect(page).toHaveURL(/q=Nix/);
  await expect(
    band.getByRole("link", { name: "Ce trimestre" }),
  ).toHaveAttribute("aria-current", "true");
});

test("on a 320 px phone, the table of the Annonces shows a block a row, and fits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await saveAnnonce(page, `Dev Pony ${Date.now().toString(36)}`, "LinkedIn");

  await page.goto("/admin/annonces");
  await expect(page.getByRole("table", { name: "Les Annonces" })).toBeHidden();
  await expect(
    page
      .getByRole("list", { name: "Les Annonces" })
      .getByRole("listitem")
      .first(),
  ).toContainText("Plateforme");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("« 3 days ago », as LinkedIn says it, fills the date of publication", async ({
  page,
}) => {
  await logIn(page);
  const form = await analyze(
    page,
    `Dev Kotlin ${Date.now().toString(36)}\nEntreprise : Lydia\nParis · 3 days ago · 54 applicants`,
  );

  const day = new Date(Date.now() - 3 * 86_400_000);
  const expected = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
  }).format(day);
  await expect(form.getByLabel("Date de publication (facultatif)")).toHaveValue(
    expected,
  );
});

test("a Date limite typed by hand: in the table, which sorts by it, the Annonces without one last", async ({
  page,
}) => {
  const job = `Dev Elixir ${Date.now().toString(36)}`;
  await logIn(page);
  await page.goto("/admin/annonces/nouvelle");
  const form = await analyze(
    page,
    "Dev Elixir H/F\nEntreprise : Hooli\nCompétences : Elixir",
  );
  await form.getByLabel("Poste", { exact: true }).fill(job);
  await form.getByLabel("Date limite (facultatif)").fill("2000-01-15");
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
  await expect(page).toHaveURL(/\/admin\/annonces\/\d+$/);
  await expect(page.getByLabel("Date limite (facultatif)")).toHaveValue(
    "2000-01-15",
  );

  const table = page.getByRole("table", { name: "Les Annonces" });
  for (const order of ["asc", "desc"]) {
    await page.goto(`/admin/annonces?sort=deadline&order=${order}`);
    // The only Annonce with a Date limite: first, whatever the order.
    await expect(table.getByRole("row").nth(1)).toContainText(job);
    await expect(table.getByRole("row").nth(1)).toContainText("15 janv. 2000");
  }
});
