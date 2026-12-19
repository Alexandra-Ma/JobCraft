import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

/** An Annonce saved on its own, then its Candidature, to send, without a CV: its page. */
async function candidature(page: Page, job: string) {
  await page.goto("/admin/annonces/nouvelle");
  const form = page.getByRole("form", { name: "Annonce" });
  await form
    .getByLabel("Texte de l'Annonce")
    .fill(`${job}\nEntreprise : Vandelay\nCompétences : React\nRéf. : VND-42`);
  await form.getByRole("button", { name: "Analyser l'Annonce" }).click();
  await expect(form.getByLabel("Poste", { exact: true })).toHaveValue(job);
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
  await expect(page).toHaveURL(/\/admin\/annonces\/\d+$/);
  await page
    .getByRole("form", { name: "Créer la Candidature" })
    .getByRole("button", { name: "Retenir et ouvrir" })
    .click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);
  return new URL(page.url()).pathname;
}

// New at each run, retries included: the database outlives a retry.
const job = (name: string) => `${name} ${Date.now().toString(36)}`;

const card = (page: Page) =>
  page.getByRole("region", { name: "Lettre et message" });
const form = (page: Page) =>
  page.getByRole("form", { name: "Lettre et message" });
const preview = (page: Page) =>
  page.getByRole("complementary", {
    name: "Aperçu du CV, de la lettre et du message",
  });
const field = (page: Page) => form(page).getByLabel("Lettre de motivation");

const axe = (page: Page) =>
  new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

/** Writes the letter from the card, and waits for its text. */
async function write(page: Page) {
  await form(page).getByRole("button", { name: "Rédiger la lettre" }).click();
  await expect(field(page)).toBeVisible();
}

test("write the letter, complete its Passage, download its PDF and copy its text", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await logIn(page);
  const name = job("Dev Erlang");
  const path = await candidature(page, name);
  const id = path.split("/").at(-1);

  // The letter comes first in the card; the CV first on the right.
  const tabs = preview(page).getByRole("tablist");
  await expect(tabs.getByRole("tab")).toHaveCount(3);
  await expect(tabs.getByRole("tab", { name: "CV" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(card(page)).toContainText("Pas encore de lettre.");
  await write(page);

  const tab = tabs.getByRole("tab", { name: /Lettre/ });
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await expect(tab).toContainText("à compléter");
  await expect(field(page)).toHaveValue(/^Madame, Monsieur,/);
  await expect(card(page)).toContainText(/\d+ mots \(visé : 250 à 350\)/);
  const panel = preview(page).getByRole("tabpanel", { name: /Lettre/ });
  // Laid out like its PDF: who it goes to, the object with the reference of the offer.
  await expect(panel).toContainText("Vandelay");
  await expect(panel).toContainText(
    `Objet : Candidature au poste de ${name} (réf. VND-42)`,
  );
  await expect(panel).toContainText(/_Lettre_Vandelay\.pdf/);
  await expect(panel.locator("mark")).toHaveText(
    "[À compléter : pourquoi cette entreprise]",
  );
  // Neither PDF nor copy while a Passage is left, and why; the route refuses too.
  await expect(panel.getByRole("button", { name: "PDF" })).toBeDisabled();
  await expect(
    panel.getByRole("button", { name: "Copier le texte" }),
  ).toBeDisabled();
  await expect(panel).toContainText(
    "Indisponible tant qu'il reste un Passage à compléter : « pourquoi cette entreprise ».",
  );
  expect(
    (await page.request.get(`/admin/lettre-fichiers/${id}`)).status(),
  ).toBe(409);
  await expect(page.getByRole("region", { name: "Journal" })).toContainText(
    "Lettre rédigée",
  );

  const completed = (await field(page).inputValue()).replace(
    "[À compléter : pourquoi cette entreprise]",
    "Votre refonte en React m'intéresse.",
  );
  await field(page).fill(completed);
  await expect(tab).toContainText("prêt");
  await page.getByRole("button", { name: /^Enregistrer/ }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Lettre et message : enregistré." }),
  ).toBeVisible();

  const download = page.waitForEvent("download");
  await panel
    .getByRole("link", { name: "Télécharger le PDF de la lettre" })
    .click();
  expect((await download).suggestedFilename()).toMatch(
    /^[A-Za-z_]+_Lettre_Vandelay\.pdf$/,
  );

  await panel.getByRole("button", { name: "Copier le texte" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Texte de la lettre copié." }),
  ).toBeVisible();
  // The text alone, without the header.
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    completed,
  );

  // The message of the same Candidature is another text, still to write.
  await expect(tabs.getByRole("tab", { name: /Message/ })).toContainText(
    "à rédiger",
  );
  await tabs.getByRole("tab", { name: /Message/ }).click();
  await expect(card(page)).toContainText("Pas encore de message.");
});

test("read the Faits of a letter, then have it written again with an instruction", async ({
  page,
}) => {
  await logIn(page);
  await candidature(page, job("Dev Pony"));
  await form(page).getByLabel("Précisions").fill("Votre produit m'intéresse.");
  await write(page);

  // What the writing relied on, with a link to the element of the Corpus.
  const report = card(page).locator("details").filter({
    hasText: "Faits utilisés à la rédaction",
  });
  await expect(report.locator("summary").first()).toHaveText(
    "Faits utilisés à la rédaction (2)",
  );
  await report.locator("summary").first().click();
  await expect(
    report.getByRole("link", { name: /^Expérience « / }).first(),
  ).toHaveAttribute("href", /^\/admin\/experiences\//);
  await expect(report).toContainText(
    "Relevé à la rédaction. Une phrase que vous retouchez n'est plus vérifiée.",
  );

  // Not retouched: written again at once, with the instruction of this version.
  await form(page).getByRole("button", { name: "Régénérer…" }).click();
  await form(page)
    .getByLabel("Consigne pour cette nouvelle version (facultative)")
    .fill("plus courte");
  await form(page).getByRole("button", { name: "Régénérer la lettre" }).click();
  await expect(field(page)).toHaveValue(/\(Consigne suivie : plus courte\)/);

  // Retouched by hand: asked first, and the text can be kept.
  await field(page).fill("Ma lettre, écrite à la main.");
  await form(page).getByRole("button", { name: "Régénérer…" }).click();
  await form(page).getByRole("button", { name: "Régénérer la lettre" }).click();
  const dialog = page.getByRole("dialog", { name: "Régénérer la lettre ?" });
  await expect(dialog).toContainText("Vous avez retouché ce texte à la main.");
  await dialog.getByRole("button", { name: "Garder mon texte" }).click();
  await expect(field(page)).toHaveValue("Ma lettre, écrite à la main.");

  await form(page).getByRole("button", { name: "Régénérer la lettre" }).click();
  await dialog.getByRole("button", { name: "Remplacer" }).click();
  await expect(field(page)).toHaveValue(/^Madame, Monsieur,/);
  // The instruction was for one version only.
  await expect(field(page)).not.toHaveValue(/Consigne suivie/);
  // Written once in the Journal, whatever the number of versions.
  await expect(
    page.getByRole("region", { name: "Journal" }).getByText("Lettre rédigée"),
  ).toHaveCount(1);
});

test("sent with a Passage left: warned, not blocked; back to send, it is completed and kept", async ({
  page,
}) => {
  await logIn(page);
  const path = await candidature(page, job("Dev Idris"));
  const file = `/admin/lettre-fichiers/${path.split("/").at(-1)}`;
  await write(page);
  const next = page.getByRole("form", { name: "Prochaine étape" });
  const tab = preview(page).getByRole("tab", { name: /Lettre/ });
  const panel = preview(page).getByRole("tabpanel", { name: /Lettre/ });

  // Told before it leaves, without blocking.
  await expect(next).toContainText(
    "La lettre garde un Passage à compléter : envoyée ainsi, elle ne pourra être ni téléchargée ni copiée.",
  );
  await next.getByRole("button", { name: "Marquer envoyée" }).click();
  await expect(form(page)).toHaveCount(0);
  await expect(card(page)).toContainText("Les textes tels qu'envoyés");
  await expect(tab).toContainText("à compléter");
  await tab.click();
  await expect(panel.getByRole("button", { name: "PDF" })).toBeDisabled();
  expect((await page.request.get(file)).status()).toBe(409);

  // Back to « à envoyer »: completed, saved, then sent for good.
  await next.getByRole("button", { name: "Autre statut…" }).click();
  await next.getByLabel("Nouveau statut").selectOption({ label: "à envoyer" });
  await next.getByRole("button", { name: "Changer le statut" }).click();
  await expect(field(page)).toBeVisible();
  await field(page).fill(
    (await field(page).inputValue()).replace(
      "[À compléter : pourquoi cette entreprise]",
      "Votre refonte en React m'intéresse.",
    ),
  );
  await page.getByRole("button", { name: /^Enregistrer/ }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Lettre et message : enregistré." }),
  ).toBeVisible();
  await expect(next).not.toContainText("Passage à compléter");
  await next.getByRole("button", { name: "Marquer envoyée" }).click();

  await expect(form(page)).toHaveCount(0);
  await expect(tab).toContainText("figé");
  await expect(panel).toContainText("Le texte tel qu'envoyé.");
  await expect(panel).toContainText("Votre refonte en React m'intéresse.");
  // Its PDF, kept as sent, is still downloaded.
  const kept = await page.request.get(file);
  expect(kept.status()).toBe(200);
  expect(kept.headers()["content-type"]).toBe("application/pdf");
  expect(kept.headers()["content-disposition"]).toMatch(
    /_Lettre_Vandelay\.pdf"$/,
  );
});

test("the PDF of a letter is not for a visitor", async ({ page, browser }) => {
  await logIn(page);
  const path = await candidature(page, job("Dev Raku"));
  const visitor = await browser.newContext();
  // Without a session, no file: the proxy sends to the login page.
  const response = await visitor.request.get(
    new URL(
      `/admin/lettre-fichiers/${path.split("/").at(-1)}`,
      page.url(),
    ).toString(),
    { maxRedirects: 0 },
  );
  expect(response.status()).not.toBe(200);
  expect(response.headers()["content-type"]).not.toBe("application/pdf");
  await visitor.close();
});

test("on a 320 px phone, the letter and its preview fit the screen", async ({
  page,
}) => {
  await logIn(page);
  await candidature(page, job("Dev Vala"));
  await page.setViewportSize({ width: 320, height: 700 });
  await write(page);
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
  expect(await overflow()).toBeLessThanOrEqual(0);

  await form(page).getByRole("button", { name: "Régénérer…" }).click();
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page
    .getByRole("form", { name: "Prochaine étape" })
    .getByRole("button", { name: "Marquer envoyée" })
    .click();
  await expect(form(page)).toHaveCount(0);
  expect(await overflow()).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, a Candidature and its letter (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await candidature(page, job(`Dev axe lettre ${colorScheme}`));
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );
    await write(page);
    await expect(page).toHaveTitle(/Backoffice/);
    expect((await axe(page)).violations).toEqual([]);

    // Sent: the read-only card, the letter as it left.
    await page
      .getByRole("form", { name: "Prochaine étape" })
      .getByRole("button", { name: "Marquer envoyée" })
      .click();
    await expect(form(page)).toHaveCount(0);
    await expect(page).toHaveTitle(/Backoffice/);
    expect((await axe(page)).violations).toEqual([]);
  });
}
