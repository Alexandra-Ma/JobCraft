import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

// La base des tests est partagée : chaque test remet ce qu'il a changé, et les valeurs
// modifiées contiennent toujours l'originale, que d'autres tests vérifient en parallèle.

async function openForms(page: Page) {
  await logIn(page);
  await page.getByRole("link", { name: "Profil et Contact" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Profil et Contact" }),
  ).toBeVisible();
}

const profileForm = (page: Page) => page.getByRole("form", { name: "Profil" });
const contactForm = (page: Page) => page.getByRole("form", { name: "Contact" });

async function save(form: ReturnType<typeof profileForm>) {
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(form.getByRole("status")).toHaveText(
    "Enregistré : le site public est à jour.",
  );
}

test("modifier le titre du Profil le publie aussitôt", async ({ page }) => {
  await openForms(page);
  const form = profileForm(page);
  const title = form.getByRole("textbox", { name: "Français" }).first();
  const original = await title.inputValue();

  await title.fill(`${original} (test e2e)`);
  await save(form);

  const profile = await (await page.request.get("/api/v1/profile")).json();
  expect(profile.title).toBe(`${original} (test e2e)`);
  await page.goto("/?route=/profile&rendu=humain");
  await expect(page.getByText(`${original} (test e2e)`).first()).toBeVisible();

  await page.goto("/admin/profil-et-contact");
  await profileForm(page)
    .getByRole("textbox", { name: "Français" })
    .first()
    .fill(original);
  await save(profileForm(page));
});

test("le téléphone, privé, ne sort pas par l'API", async ({ page }) => {
  await openForms(page);
  const form = contactForm(page);
  await form.getByLabel("Téléphone").fill("06 12 34 56 78");
  await save(form);

  const contact = await (await page.request.get("/api/v1/contact")).text();
  expect(contact).not.toContain("06 12 34 56 78");
  await expect(form.getByLabel("Téléphone")).toHaveValue("06 12 34 56 78");

  await form.getByLabel("Téléphone").fill("");
  await save(form);
});

test("une erreur s'affiche à côté du champ, sans perdre la saisie", async ({
  page,
}) => {
  await openForms(page);
  const form = contactForm(page);
  await form.getByLabel("Adresse e-mail").fill("pas-une-adresse@");
  await form.getByLabel("Téléphone").fill("saisie gardée");

  await form.getByRole("button", { name: "Enregistrer" }).click();

  await expect(form.getByRole("status")).toContainText("erreurs");
  await expect(form.getByLabel("Adresse e-mail")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(form.getByText("Adresse e-mail invalide.")).toBeVisible();
  await expect(form.getByLabel("Téléphone")).toHaveValue("saisie gardée");
});

test("les liens de Contact s'ajoutent, se réordonnent et se suppriment", async ({
  page,
}) => {
  await openForms(page);
  const form = contactForm(page);
  const linkIds = async () =>
    (await (await page.request.get("/api/v1/contact")).json()).links.map(
      (link: { id: string }) => link.id,
    );
  const original: string[] = await linkIds();

  await form.getByRole("button", { name: "Ajouter un lien" }).click();
  const last = original.length;
  await form.locator(`[name="links.${last}.id"]`).fill("mastodon");
  await form.locator(`[name="links.${last}.label"]`).fill("Mastodon");
  await form
    .locator(`[name="links.${last}.url"]`)
    .fill("http://mastodon.social/@x");
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(form.getByText("Adresse https:// invalide.")).toBeVisible();

  await form
    .locator(`[name="links.${last}.url"]`)
    .fill("https://mastodon.social/@x");
  await form
    .getByRole("button", { name: `Monter le lien ${last + 1}` })
    .click();
  await save(form);
  expect(await linkIds()).toEqual([
    ...original.slice(0, -1),
    "mastodon",
    ...original.slice(-1),
  ]);

  await form.getByRole("button", { name: `Supprimer le lien ${last}` }).click();
  await save(form);
  expect(await linkIds()).toEqual(original);
});

test("axe, formulaires Profil et Contact avec une erreur", async ({ page }) => {
  await openForms(page);
  await contactForm(page).getByLabel("Adresse e-mail").fill("x@");
  await contactForm(page).getByRole("button", { name: "Enregistrer" }).click();
  await expect(
    contactForm(page).getByText("Adresse e-mail invalide."),
  ).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

  expect(results.violations).toEqual([]);
});
