import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

/** An Annonce saved on its own, then its Candidature, to send, without a CV: its page. */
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
  await page
    .getByRole("form", { name: "Créer la Candidature" })
    .getByRole("button", { name: "Retenir et ouvrir" })
    .click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);
  return new URL(page.url()).pathname;
}

/** A Candidature spontanée or a Transmission, to send, without a CV: its page. */
async function direct(
  page: Page,
  type: "Spontanée" | "Transmission",
  recipient: string,
) {
  await page.goto("/admin/candidatures/nouvelle");
  await page.getByRole("button", { name: type, exact: true }).click();
  const form = page.getByRole("form", { name: "Créer la Candidature" });
  await form
    .getByLabel(
      type === "Spontanée"
        ? "Entreprise"
        : "Destinataire (organisme, cabinet, personne)",
    )
    .fill(recipient);
  await form.getByRole("button", { name: "Créer la Candidature" }).click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);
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

const axe = (page: Page) =>
  new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

/** Shows the message in the card: the letter comes first. */
const choose = (page: Page) =>
  form(page)
    .getByRole("group", { name: "Texte à rédiger" })
    .getByRole("button", { name: "Message d'accompagnement" })
    .click();

/** Writes the message from the card, and waits for its text. */
async function write(page: Page) {
  await choose(page);
  await form(page).getByRole("button", { name: "Rédiger le message" }).click();
  await expect(form(page).getByLabel("Message d'accompagnement")).toBeVisible();
}

test("write the message, complete its Passage, save it and copy it", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await logIn(page);
  const name = job("Dev Elixir");
  await candidature(page, name);

  // Nothing of the page went away: its next step, its CV, its Annonce, its notes.
  await expect(
    page.getByRole("region", { name: "Prochaine étape" }),
  ).toContainText("Envoyer la Candidature");
  await expect(
    page.getByRole("region", { name: "Annonce", exact: true }),
  ).toContainText("Texte de l'Annonce");
  await expect(page.getByRole("form", { name: "Notes" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Journal" })).toBeVisible();
  // The CV comes first on the right, as before.
  const tabs = preview(page).getByRole("tablist");
  await expect(tabs.getByRole("tab", { name: "CV" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(
    preview(page).getByRole("region", { name: "CV", exact: true }),
  ).toContainText("Aucun CV");
  await expect(tabs.getByRole("tab", { name: /Message/ })).toContainText(
    "à rédiger",
  );

  // Without Précisions, the card warns: the motivation will be a Passage.
  await expect(card(page)).toContainText(
    "Sans Précisions, la motivation sera un Passage à compléter",
  );
  await write(page);

  const tab = tabs.getByRole("tab", { name: /Message/ });
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await expect(tab).toContainText("à compléter");
  const text = form(page).getByLabel("Message d'accompagnement");
  await expect(text).toHaveValue(/^Bonjour,/);
  await expect(text).toHaveValue(new RegExp(name));
  await expect(card(page)).toContainText(
    "1 Passage à compléter : « pourquoi cette entreprise ».",
  );
  await expect(card(page)).toContainText(
    /\d+ caractères \(visé : 600 à 1.000\)/,
  );
  const panel = preview(page).getByRole("tabpanel", { name: /Message/ });
  await expect(panel.locator("mark")).toHaveText(
    "[À compléter : pourquoi cette entreprise]",
  );
  // No copy while a Passage is left, and why.
  await expect(panel.getByRole("button", { name: "Copier" })).toBeDisabled();
  await expect(panel).toContainText(
    "Indisponible tant qu'il reste un Passage à compléter : « pourquoi cette entreprise ».",
  );
  await expect(page.getByRole("region", { name: "Journal" })).toContainText(
    "Message rédigé",
  );

  // Completed by hand: the preview follows the typing, then it is saved.
  const completed = (await text.inputValue()).replace(
    "[À compléter : pourquoi cette entreprise]",
    "Votre refonte en React m'intéresse.",
  );
  await text.fill(completed);
  await expect(panel.locator("mark")).toHaveCount(0);
  await expect(tab).toContainText("prêt");
  await expect(panel).toContainText("Votre refonte en React m'intéresse.");
  await page.getByRole("button", { name: /^Enregistrer/ }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Lettre et message : enregistré." }),
  ).toBeVisible();

  await panel.getByRole("button", { name: "Copier" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Message copié." }),
  ).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    completed,
  );

  // Saved: it is still there after a reload.
  await page.reload();
  await expect(form(page).getByLabel("Message d'accompagnement")).toHaveValue(
    completed,
  );
});

test("the Précisions are saved, and written into the message", async ({
  page,
}) => {
  await logIn(page);
  await candidature(page, job("Dev Gleam"));

  await form(page)
    .getByLabel("Précisions")
    .fill("Votre produit sert mon équipe depuis deux ans.");
  await expect(card(page)).not.toContainText("Sans Précisions");
  await write(page);

  await expect(form(page).getByLabel("Message d'accompagnement")).toHaveValue(
    /Votre produit sert mon équipe depuis deux ans\./,
  );
  await expect(form(page).getByLabel("Précisions")).toHaveValue(
    "Votre produit sert mon équipe depuis deux ans.",
  );
  await expect(
    preview(page)
      .getByRole("tablist")
      .getByRole("tab", { name: /Message/ }),
  ).toContainText("prêt");
});

test("through an Intermédiaire, the message asks nothing about the company", async ({
  page,
}) => {
  await logIn(page);
  await candidature(page, job("Cabinet"));

  const box = form(page).getByLabel(
    "Annonce publiée par un Intermédiaire, employeur non nommé",
  );
  await expect(box).not.toBeChecked();
  await expect(form(page)).toContainText("Sans Précisions, la motivation");
  await box.check();
  await expect(form(page)).not.toContainText("Sans Précisions, la motivation");

  await write(page);
  await expect(
    form(page).getByLabel("Message d'accompagnement"),
  ).not.toHaveValue(/À compléter/);
  // The box is kept with the Candidature.
  await page.reload();
  await expect(
    form(page).getByLabel(
      "Annonce publiée par un Intermédiaire, employeur non nommé",
    ),
  ).toBeChecked();
});

test("a Candidature spontanée needs its Précisions to write a message", async ({
  page,
}) => {
  await logIn(page);
  await direct(page, "Spontanée", job("Initech"));

  await choose(page);
  await form(page).getByRole("button", { name: "Rédiger le message" }).click();
  const precisions = form(page).getByLabel("Précisions");
  await expect(precisions).toHaveAttribute("aria-invalid", "true");
  await expect(form(page)).toContainText(
    "Sans texte d'Annonce, les Précisions sont nécessaires",
  );

  await precisions.fill("J'écris à Mme Durand, pour un poste en React.");
  await write(page);
  await expect(form(page).getByLabel("Message d'accompagnement")).toHaveValue(
    /J'écris à Mme Durand, pour un poste en React\./,
  );
});

test("a Transmission has neither card nor tabs", async ({ page }) => {
  await logIn(page);
  await direct(page, "Transmission", job("France Travail"));

  await expect(
    page.getByRole("region", { name: "Prochaine étape" }),
  ).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await expect(page.getByRole("tablist")).toHaveCount(0);
  await expect(
    page
      .getByRole("complementary", { name: "Aperçu du CV", exact: true })
      .getByRole("region", { name: "CV", exact: true }),
  ).toBeVisible();
});

test("once sent, the message no longer changes", async ({ page }) => {
  await logIn(page);
  await candidature(page, job("Dev Crystal"));
  await form(page).getByLabel("Précisions").fill("Votre produit m'intéresse.");
  await write(page);

  const next = page.getByRole("form", { name: "Prochaine étape" });
  await next.getByRole("button", { name: "Marquer envoyée" }).click();
  // Read only: neither field nor button, and the Précisions as they left.
  await expect(form(page)).toHaveCount(0);
  await expect(card(page)).toContainText("Les textes tels qu'envoyés");
  await expect(card(page)).toContainText("Votre produit m'intéresse.");

  await preview(page)
    .getByRole("tab", { name: /Message/ })
    .click();
  const panel = preview(page).getByRole("tabpanel", { name: /Message/ });
  await expect(panel).toContainText("Votre produit m'intéresse.");
  await expect(panel).toContainText("Le texte tel qu'envoyé.");
  await expect(
    preview(page).getByRole("tab", { name: /Message/ }),
  ).toContainText("figé");
});

test("on a 320 px phone, the card and the message fit the screen", async ({
  page,
}) => {
  await logIn(page);
  await candidature(page, job("Dev Odin"));
  await page.setViewportSize({ width: 320, height: 700 });
  await write(page);

  for (const tab of ["CV", /Lettre/, /Message/]) {
    await preview(page).getByRole("tab", { name: tab }).click();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, String(tab)).toBeLessThanOrEqual(0);
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, a Candidature and its message (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await candidature(page, job(`Dev axe message ${colorScheme}`));
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );
    // Before writing: the empty Précisions, their warning, the CV tab.
    expect((await axe(page)).violations).toEqual([]);

    await write(page);
    await expect(page).toHaveTitle(/Backoffice/);
    // Written: the Passage to complete, its preview, the blocked copy.
    expect((await axe(page)).violations).toEqual([]);
  });
}
