import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

/**
 * An Annonce saved on its own, then its Candidature, to send, without a CV: its page.
 * New at each run, retries included: the database outlives a retry.
 */
async function candidature(page: Page, job: string) {
  await page.goto("/admin/annonces/nouvelle");
  const form = page.getByRole("form", { name: "Annonce" });
  await form
    .getByLabel("Texte de l'Annonce")
    .fill(`${job}\nEntreprise : Vandelay\nCompétences : React`);
  await form.getByRole("button", { name: "Analyser l'Annonce" }).click();
  await expect(form.getByLabel("Poste", { exact: true })).toHaveValue(job);
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
  await expect(page).toHaveURL(/\/admin\/annonces\/\d+$/);
  const annonce = new URL(page.url()).pathname;
  await page
    .getByRole("form", { name: "Créer la Candidature" })
    .getByRole("button", { name: "Retenir et ouvrir" })
    .click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);
  return { annonce, page: new URL(page.url()).pathname };
}

const job = (name: string) => `${name} ${Date.now().toString(36)}`;

/** The card « Prochaine étape » of a Candidature, and its one date. */
const nextStep = (page: Page) => {
  const form = page.getByRole("form", { name: "Prochaine étape" });
  return { form, date: form.getByLabel(/^(Envoyée le|Le)$/) };
};

/** Moves the Candidature, from its page, to any status on a date: « Autre statut… ». */
async function changeStatus(page: Page, status: string, date: string) {
  const { form, date: field } = nextStep(page);
  const other = form.getByLabel("Nouveau statut");
  if (!(await other.isVisible())) {
    await form.getByRole("button", { name: "Autre statut…" }).click();
  }
  await other.selectOption({ label: status });
  await field.fill(date);
  await form.getByRole("button", { name: "Changer le statut" }).click();
  await expect(field).not.toHaveValue(date);
}

/**
 * Clicks a button of the card, on a date. Once answered, the form is back to today:
 * a date typed before that would be lost.
 */
async function step(page: Page, button: string, date: string) {
  const { form, date: field } = nextStep(page);
  await field.fill(date);
  await form.getByRole("button", { name: button, exact: true }).click();
  await expect(field).not.toHaveValue(date);
}

test("mark it sent on a date, then undo it from the toast", async ({
  page,
}) => {
  await logIn(page);
  await candidature(page, job("Dev Haskell"));
  const card = page.getByRole("region", { name: "Prochaine étape" });
  await expect(card).toContainText("Envoyer la Candidature");

  await step(page, "Marquer envoyée", "2026-10-29");
  const toast = page
    .getByRole("status")
    .filter({ hasText: "Statut changé : envoyée." });
  await expect(toast).toBeVisible();
  await expect(card).toContainText("Envoyée le 29 octobre 2026");

  await toast.getByRole("button", { name: "Annuler" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Changement annulé." }),
  ).toBeVisible();
  await expect(card).toContainText("Envoyer la Candidature");
});

test("an interview, an offer, then back to send through « Autre statut… »", async ({
  page,
}) => {
  await logIn(page);
  await candidature(page, job("Dev Zig"));
  const card = page.getByRole("region", { name: "Prochaine étape" });

  await step(page, "Marquer envoyée", "2026-10-20");
  // Long without news: to follow up, with the same buttons.
  await expect(card).toContainText("À relancer");
  await step(page, "Entretien", "2026-10-25");
  await expect(card).toContainText("Entretien en cours");
  await step(page, "Offre reçue", "2026-10-30");
  await expect(card).toContainText("Candidature close");
  await expect(page.getByRole("region", { name: "Journal" })).toContainText(
    "Statut : entretien → offre",
  );

  await changeStatus(page, "à envoyer", "2026-10-31");
  await expect(card).toContainText("Envoyer la Candidature");
});

test("sent without a CV: warned first, then its CV no longer changes, until it is back to send", async ({
  page,
}) => {
  await logIn(page);
  await candidature(page, job("Dev Nim"));
  const warning = nextStep(page)
    .form.getByRole("note")
    .filter({ hasText: "Aucun CV sur cette Candidature" });
  const change = page.getByRole("form", { name: "Changer le CV" });
  await expect(change).toBeVisible();

  // It warns, it does not block.
  await expect(warning).toBeVisible();
  await step(page, "Marquer envoyée", "2026-10-29");
  await expect(
    page.getByRole("status").filter({ hasText: "Statut changé : envoyée." }),
  ).toBeVisible();

  await expect(change).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "CV", exact: true }),
  ).toContainText("Elle est partie sans CV");
  await expect(warning).toHaveCount(0);

  await changeStatus(page, "à envoyer", "2026-10-30");
  await expect(change).toBeVisible();
});

test("generate a CV from a Candidature to send: joined at once, and a way back from the CV", async ({
  page,
}) => {
  await logIn(page);
  const made = await candidature(page, job("Dev Odin"));
  const preview = page.getByRole("complementary", { name: "Aperçu du CV" });
  await expect(preview).toContainText("Aucun CV pour l'instant.");

  // Without a CV, writing one is the next step: sending stays beside.
  const card = page.getByRole("region", { name: "Prochaine étape" });
  await expect(
    card.getByRole("button", { name: "Marquer envoyée" }),
  ).toBeVisible();
  await card.getByRole("button", { name: "Générer un CV" }).click();
  await expect(page).toHaveURL(/\/admin\/cv\/\d+$/);
  // Its own report, not a toast: another test's CV may be done first.
  await expect(page.getByRole("region", { name: "Rapport" })).toBeVisible();
  await page.getByRole("link", { name: "Retour à la Candidature" }).click();

  await expect(page).toHaveURL(new RegExp(`${made.page}$`));
  await expect(
    page
      .getByRole("region", { name: "CV", exact: true })
      .getByRole("link", { name: /brouillon/ }),
  ).toBeVisible();
  await expect(preview.locator("iframe")).toBeVisible();
  await expect(page.getByRole("region", { name: "Journal" })).toContainText(
    "CV joint : Vandelay",
  );
  // With its CV, sending is the next step, and another CV a quiet link beside it.
  await expect(card.getByRole("button", { name: "Générer un CV" })).toHaveCount(
    0,
  );
  await expect(
    preview.getByRole("button", { name: "Générer un nouveau CV" }),
  ).toBeVisible();

  // « Aucun CV », chosen in the list, takes it away at once.
  await preview.getByLabel("Changer de CV").selectOption({ label: "Aucun CV" });
  await expect(
    page.getByRole("status").filter({ hasText: "CV retiré." }),
  ).toBeVisible();
  await expect(preview).toContainText("Aucun CV pour l'instant.");
  await expect(
    card.getByRole("button", { name: "Générer un CV" }),
  ).toBeVisible();
});

test("relance twice: counted, dated, in the Journal and on the card of the Liste", async ({
  page,
}) => {
  const name = job("Dev Erlang");
  await logIn(page);
  await candidature(page, name);
  await step(page, "Marquer envoyée", "2026-10-20");

  for (const date of ["2026-10-27", "2026-11-03"]) {
    await step(page, "Relancer", date);
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Relance enregistrée." })
        .last(),
    ).toBeVisible();
  }

  const followUp = page.getByRole("region", { name: "Prochaine étape" });
  await expect(followUp).toContainText("2 relances : 27/10, 03/11");
  await expect(page.getByRole("region", { name: "Journal" })).toContainText(
    "Relance (statut : envoyée → relancée)",
  );
  await page.goto("/admin/candidatures");
  await expect(
    page
      .getByRole("table", { name: "Les Candidatures" })
      .getByRole("row")
      .filter({ hasText: name }),
  ).toContainText("relance");
});

test("the status menu of a card changes it at once; the notes are saved", async ({
  page,
}) => {
  const name = job("Dev Elixir");
  await logIn(page);
  const { page: fiche } = await candidature(page, name);

  // The menu of its row, in the table of the Candidatures.
  await page.goto("/admin/candidatures");
  await page
    .getByRole("combobox", { name: `Statut de « ${name} · Vandelay »` })
    .selectOption({ label: "envoyée" });
  await expect(
    page.getByRole("status").filter({ hasText: "Statut changé : envoyée." }),
  ).toBeVisible();
  await page.goto(fiche);
  await expect(
    page.getByRole("region", { name: "Prochaine étape" }),
  ).toContainText("En attente d'une réponse");

  await page.getByRole("textbox", { name: "Notes" }).fill("Contact : Léa, RH.");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Notes enregistrées." }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Notes" })).toHaveValue(
    "Contact : Léa, RH.",
  );
});

test("notes of several lines, once saved, show no save bar", async ({
  page,
}) => {
  await logIn(page);
  const { page: fiche } = await candidature(page, job("Dev Gleam"));
  const notes = page.getByRole("textbox", { name: "Notes" });
  const save = page.getByRole("button", { name: "Enregistrer" });

  // A browser sends the line breaks of a text area as `\r\n`.
  await notes.fill("Contact : Léa, RH.\nRappeler jeudi.");
  await save.click();
  await expect(
    page.getByRole("status").filter({ hasText: "Notes enregistrées." }),
  ).toBeVisible();
  await expect(save).toHaveCount(0);

  // Through a link: the form is rendered in the browser, not by the server.
  await page.goto("/admin/candidatures");
  await page.locator(`main a[href="${fiche}"]:visible`).first().click();
  await expect(notes).toHaveValue("Contact : Léa, RH.\nRappeler jeudi.");
  await expect(save).toHaveCount(0);
});

test("delete a Candidature after confirming: back to the Liste, its Annonce to be dealt with", async ({
  page,
}) => {
  const name = job("Dev Scala");
  await logIn(page);
  const { annonce } = await candidature(page, name);

  // From the keyboard: the menu opens on its first action, Échap gives the focus back.
  const more = page.getByRole("button", { name: "Autres actions" });
  const remove = page.getByRole("menuitem", {
    name: "Supprimer la Candidature…",
  });
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(remove).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(remove).toHaveCount(0);
  await expect(more).toBeFocused();

  await more.click();
  await remove.click();
  await page
    .getByRole("dialog", { name: "Supprimer cette Candidature ?" })
    .getByRole("button", { name: "Supprimer" })
    .click();

  await expect(page).toHaveURL(/\/admin\/candidatures$/);
  await expect(
    page.getByRole("status").filter({ hasText: "Suppression effectuée" }),
  ).toBeVisible();
  await page.goto(annonce);
  await expect(page.getByRole("main")).toContainText("à traiter");
  await expect(
    page.getByRole("form", { name: "Créer la Candidature" }),
  ).toBeVisible();
});

test("on a 320 px phone, a Candidature and the Liste fit the screen", async ({
  page,
}) => {
  await logIn(page);
  const { page: path } = await candidature(page, job("Dev Nim"));
  await page.setViewportSize({ width: 320, height: 700 });

  for (const address of [path, "/admin/candidatures"]) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, address).toBeLessThanOrEqual(0);
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, a Candidature followed and the Liste (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await candidature(page, job(`Dev axe ${colorScheme}`));
    await step(page, "Marquer envoyée", "2026-10-20");
    await expect(
      nextStep(page).form.getByRole("button", { name: "Relancer" }),
    ).toBeVisible();
    // Refreshed after the change: its title back before the audit.
    await expect(page).toHaveTitle(/Backoffice/);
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
