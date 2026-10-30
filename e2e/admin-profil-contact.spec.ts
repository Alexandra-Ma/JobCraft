import AxeBuilder from "@axe-core/playwright";
import { logIn, openSection } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

// La base des tests est partagée : chaque test remet ce qu'il a changé, et les valeurs
// modifiées contiennent toujours l'originale, que d'autres tests vérifient en parallèle.

async function openForms(page: Page) {
  await logIn(page);
  await openSection(page, "Profil et Contact");
  await expect(
    page.getByRole("heading", { level: 1, name: "Profil et Contact" }),
  ).toBeVisible();
}

// One form for both, one save button: the Profile and the Contact are its sections.
const form = (page: Page) =>
  page.getByRole("form", { name: "Profil et Contact" });
const profileForm = (page: Page) =>
  form(page).getByRole("region", { name: "Profil" });
const contactForm = (page: Page) =>
  form(page).getByRole("region", { name: "Contact" });

async function save(page: Page) {
  await form(page).getByRole("button", { name: "Enregistrer" }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Enregistré : le site public est à jour." }),
  ).toBeVisible();
}

test("modifier le titre du Profil le publie aussitôt", async ({ page }) => {
  await openForms(page);
  const section = profileForm(page);
  const title = section.getByRole("textbox", { name: "Français" }).first();
  const original = await title.inputValue();

  await title.fill(`${original} (test e2e)`);
  await save(page);

  const profile = await (await page.request.get("/api/v1/profile")).json();
  expect(profile.title).toBe(`${original} (test e2e)`);
  await page.goto("/?route=/profile&rendu=humain");
  await expect(page.getByText(`${original} (test e2e)`).first()).toBeVisible();

  await page.goto("/admin/profil-et-contact");
  await profileForm(page)
    .getByRole("textbox", { name: "Français" })
    .first()
    .fill(original);
  await save(page);
});

test("le téléphone, privé, ne sort pas par l'API", async ({ page }) => {
  await openForms(page);
  const section = contactForm(page);
  await section.getByLabel("Téléphone").fill("06 12 34 56 78");
  await save(page);

  const contact = await (await page.request.get("/api/v1/contact")).text();
  expect(contact).not.toContain("06 12 34 56 78");
  await expect(section.getByLabel("Téléphone")).toHaveValue("06 12 34 56 78");

  await section.getByLabel("Téléphone").fill("");
  await save(page);
});

test("une erreur s'affiche à côté du champ, sans perdre la saisie", async ({
  page,
}) => {
  await openForms(page);
  const section = contactForm(page);
  await section.getByLabel("Adresse e-mail").fill("pas-une-adresse@");
  await section.getByLabel("Téléphone").fill("saisie gardée");

  await form(page).getByRole("button", { name: "Enregistrer" }).click();

  await expect(
    page.getByRole("alert").filter({ hasText: /erreurs/ }),
  ).toBeVisible();
  await expect(section.getByLabel("Adresse e-mail")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(section.getByText("Adresse e-mail invalide.")).toBeVisible();
  await expect(section.getByLabel("Téléphone")).toHaveValue("saisie gardée");
});

test("les liens de Contact s'ajoutent, se réordonnent et se suppriment", async ({
  page,
}) => {
  await openForms(page);
  const section = contactForm(page);
  const linkIds = async () =>
    (await (await page.request.get("/api/v1/contact")).json()).links.map(
      (link: { id: string }) => link.id,
    );
  const original: string[] = await linkIds();

  await section.getByRole("button", { name: "Ajouter un lien" }).click();
  const last = original.length;
  await section.locator(`[name="contact.links.${last}.id"]`).fill("mastodon");
  await section
    .locator(`[name="contact.links.${last}.label"]`)
    .fill("Mastodon");
  await section
    .locator(`[name="contact.links.${last}.url"]`)
    .fill("http://mastodon.social/@x");
  await form(page).getByRole("button", { name: "Enregistrer" }).click();
  await expect(section.getByText("Adresse https:// invalide.")).toBeVisible();

  await section
    .locator(`[name="contact.links.${last}.url"]`)
    .fill("https://mastodon.social/@x");
  await section
    .getByRole("button", { name: `Monter le lien ${last + 1}` })
    .click();
  await save(page);
  expect(await linkIds()).toEqual([
    ...original.slice(0, -1),
    "mastodon",
    ...original.slice(-1),
  ]);

  await section
    .getByRole("button", { name: `Supprimer le lien ${last}` })
    .click();
  await save(page);
  expect(await linkIds()).toEqual(original);
});

test("axe, formulaires Profil et Contact avec une erreur", async ({ page }) => {
  await openForms(page);
  await contactForm(page).getByLabel("Adresse e-mail").fill("x@");
  await form(page).getByRole("button", { name: "Enregistrer" }).click();
  await expect(
    contactForm(page).getByText("Adresse e-mail invalide."),
  ).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

  expect(results.violations).toEqual([]);
});
