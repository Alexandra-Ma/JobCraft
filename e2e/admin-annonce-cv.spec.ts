import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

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

test("generate a CV from the page of an Annonce: the CV links back to it, which lists it", async ({
  page,
}) => {
  // New at each run, retries included: the database outlives a retry.
  const job = `Dev Elm ${Date.now().toString(36)}`;
  await logIn(page);
  const annonce = await saveAnnonce(page, job, "Umbrella");

  await page
    .getByRole("region", { name: "CV", exact: true })
    .getByRole("button", { name: "Générer un CV" })
    .click();

  await expect(page).toHaveURL(/\/admin\/cv\/\d+$/);
  const cv = new URL(page.url()).pathname;
  await expect(
    page.getByRole("heading", { level: 1, name: `Umbrella · ${job}` }),
  ).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "CV prêt" }),
  ).toBeVisible();
  await page
    .getByRole("region", { name: "Annonce" })
    .getByRole("link", { name: `${job} · Umbrella` })
    .click();
  await expect(page).toHaveURL(new RegExp(`${annonce}$`));
  await expect(
    page.getByRole("region", { name: "CV", exact: true }).getByRole("link", {
      name: `Umbrella · ${job}`,
    }),
  ).toHaveAttribute("href", cv);
});

test("choose a saved Annonce in Nouveau CV: the CV is written for it, not for a copy", async ({
  page,
}) => {
  const job = `Dev Gleam ${Date.now().toString(36)}`;
  await logIn(page);
  const annonce = await saveAnnonce(page, job, "Initech");

  await page.goto("/admin/cv/nouveau");
  const chosen = page.getByRole("form", { name: "Annonce enregistrée" });
  await chosen
    .getByLabel("Une Annonce enregistrée")
    .selectOption({ label: `${job} · Initech · à traiter` });
  await chosen.getByRole("button", { name: "Générer le CV" }).click();

  await expect(page).toHaveURL(/\/admin\/cv\/\d+$/);
  await expect(
    page.getByRole("region", { name: "Annonce" }).getByRole("link"),
  ).toHaveAttribute("href", annonce);
});

test("on a 320 px phone, Nouveau CV with saved Annonces fits the screen and passes axe", async ({
  page,
}) => {
  await logIn(page);
  await saveAnnonce(
    page,
    `Développeuse frontend senior avec un intitulé très long ${Date.now().toString(36)}`,
    "Une entreprise au nom interminable",
  );
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/admin/cv/nouveau");
  await expect(
    page.getByRole("form", { name: "Annonce enregistrée" }),
  ).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("a link already saved, pasted in Nouveau CV: told, then the CV is written for the Annonce saved, corrected", async ({
  page,
}) => {
  const suffix = Date.now().toString(36);
  const link = `https://jobs-${suffix}.example/offre/9`;
  await logIn(page);
  await page.goto("/admin/annonces/nouvelle");
  let form = page.getByRole("form", { name: "Annonce" });
  await form
    .getByLabel("Texte de l'Annonce")
    .fill(`Dev Nim ${suffix}\nEntreprise : Vandelay`);
  await form.getByRole("button", { name: "Analyser l'Annonce" }).click();
  await form.getByLabel("Lien de l'offre (facultatif)").fill(link);
  await form.getByRole("button", { name: "Enregistrer l'Annonce" }).click();
  await expect(page).toHaveURL(/\/admin\/annonces\/\d+$/);
  const annonce = new URL(page.url()).pathname;

  await page.goto("/admin/cv/nouveau");
  form = page.getByRole("form", { name: "Annonce", exact: true });
  await form.getByLabel("Ou son lien").fill(link);
  await form
    .getByLabel("Texte de l'Annonce")
    .fill(`Dev Nim ${suffix}\nEntreprise : Vandelay`);
  await form.getByRole("button", { name: "Analyser l'Annonce" }).click();
  await form
    .getByLabel("Poste", { exact: true })
    .fill(`Dev Nim senior ${suffix}`);
  await form.getByLabel("Lien de l'offre (facultatif)").fill(link);
  await form.getByRole("button", { name: "Générer le CV" }).click();

  const warning = page.getByRole("alert").filter({ hasText: "même lien" });
  await expect(warning.getByRole("link")).toHaveAttribute("href", annonce);
  await warning
    .getByRole("button", { name: "Corriger l'Annonce enregistrée et générer" })
    .click();
  await expect(page).toHaveURL(/\/admin\/cv\/\d+$/);
  await expect(page.getByRole("region", { name: "Rapport" })).toBeVisible();
  await page.goto(annonce);
  await expect(
    page.getByRole("heading", { level: 1, name: `Dev Nim senior ${suffix}` }),
  ).toBeVisible();
});
