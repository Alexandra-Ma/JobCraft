import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const nav = (page: Page) =>
  page.getByRole("navigation", { name: "Navigation du Backoffice" });

/** The day `days` ago in Paris, `YYYY-MM-DD`. */
const daysAgo = (days: number) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(
    new Date(Date.now() - days * 86_400_000),
  );

/**
 * An Annonce saved on its own, then its Candidature sent `days` ago, without a CV: its
 * page. New at each run, retries included: the database outlives a retry.
 */
async function sentCandidature(page: Page, job: string, days: number) {
  await page.goto("/admin/annonces/nouvelle");
  const form = page.getByRole("form", { name: "Annonce" });
  await form
    .getByLabel("Texte de l'Annonce")
    .fill(`${job}\nEntreprise : Kramerica\nCompétences : React`);
  await form.getByRole("button", { name: "Analyser l'Annonce" }).click();
  await expect(form.getByLabel("Poste", { exact: true })).toHaveValue(job);
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
  await expect(page).toHaveURL(/\/admin\/annonces\/\d+$/);
  const create = page.getByRole("form", { name: "Créer la Candidature" });
  await create.getByLabel("CV", { exact: true }).selectOption("");
  await create.getByLabel("Envoyée").check();
  await create.getByLabel("Date d'envoi").fill(daysAgo(days));
  await create.getByRole("button", { name: "Créer la Candidature" }).click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/\d+$/);
  return new URL(page.url()).pathname;
}

/** Sets the follow-up threshold in the Réglages. */
async function setThreshold(page: Page, days: number) {
  await page.goto("/admin/reglages");
  await page.getByLabel("Seuil de relance, en jours").fill(String(days));
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Réglages enregistrés." }),
  ).toBeVisible();
}

// The threshold is shared by the whole Backoffice: one test changes it, and puts it back.
test("a Candidature sent long ago is to follow up, from the threshold of the Réglages", async ({
  page,
}) => {
  const job = `Dev Ada ${Date.now().toString(36)}`;
  await logIn(page);
  const candidature = await sentCandidature(page, job, 20);

  // 20 days without news, over the default 7: on its page, in the Liste, at home.
  await expect(page.getByRole("main")).toContainText("depuis 20 jours");
  await expect(page.getByRole("main")).toContainText("À relancer");
  await page.goto("/admin/candidatures");
  const row = page
    .getByRole("table", { name: "Les Candidatures" })
    .getByRole("row")
    .filter({ hasText: job });
  await expect(row).toContainText("20 j");
  await expect(row).toContainText("à relancer");
  await page.goto("/admin/candidatures?badge=%C3%A0%20relancer");
  await expect(
    page
      .getByRole("table", { name: "Les Candidatures" })
      .getByRole("link", { name: new RegExp(job) }),
  ).toBeVisible();
  await nav(page).getByRole("link", { name: "Accueil" }).click();
  await expect(
    page
      .getByRole("region", { name: "À relancer" })
      .getByRole("link", { name: new RegExp(job) }),
  ).toHaveAttribute("href", candidature);

  // Over the threshold set to 30 days, it is no longer to follow up.
  try {
    await setThreshold(page, 30);
    await page.goto(candidature);
    await expect(page.getByRole("main")).toContainText("depuis 20 jours");
    await expect(page.getByRole("main")).not.toContainText("À relancer");
  } finally {
    await setThreshold(page, 7);
  }
});

test("the threshold is between 1 and 60 days, told beside the field", async ({
  page,
}) => {
  await logIn(page);
  // At the bottom of the sidebar, beside the export: out of the navigation itself.
  await page.getByRole("link", { name: "Réglages", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/reglages$/);
  await page.getByLabel("Seuil de relance, en jours").fill("90");
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(page.getByText("Au plus 60 jours.")).toBeVisible();
  await expect(page.getByLabel("Seuil de relance, en jours")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
});

test("on a 320 px phone, the home page leads to the Réglages, which fit the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await page.getByRole("main").getByRole("link", { name: "Réglages" }).click();
  await expect(page).toHaveURL(/\/admin\/reglages$/);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, the Réglages and a Candidature to follow up (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    const axe = () =>
      new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
    await page.goto("/admin/reglages");
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );
    expect((await axe()).violations).toEqual([]);

    await sentCandidature(
      page,
      `Dev axe ${colorScheme} ${Date.now().toString(36)}`,
      40,
    );
    await expect(page.getByRole("main")).toContainText("À relancer");
    expect((await axe()).violations).toEqual([]);
  });
}
