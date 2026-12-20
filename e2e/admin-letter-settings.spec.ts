import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

const form = (page: Page) => page.getByRole("form", { name: "Lettres" });
const save = (page: Page) =>
  page.getByRole("button", { name: /^Enregistrer/ }).click();
const saved = (page: Page) =>
  page.getByRole("status").filter({
    hasText: "Réglages des lettres enregistrés",
  });

// The Réglages are shared by the whole Backoffice: one test changes them, and puts
// them back.
test("the Consignes de rédaction and a Lettre modèle are saved, within their length", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/reglages");
  const section = page.getByRole("region", { name: "Lettres" });
  // Each field says how to use it, and where the letters go.
  await expect(section).toContainText(
    "Ce qui ne concerne qu'une Candidature s'écrit dans ses Précisions.",
  );
  await expect(section).toContainText(
    "Elles s'ajoutent aux règles de l'app (rien n'est inventé, une page au plus) sans pouvoir les contredire.",
  );
  await expect(section).toContainText(
    "Elles sont envoyées au fournisseur du modèle avec le Corpus à chaque rédaction.",
  );
  const instructions = form(page).getByLabel("Consignes de rédaction");
  await expect(instructions).toHaveAttribute(
    "placeholder",
    /^Ex\. : Ton direct/,
  );
  const threshold = await page
    .getByLabel("Seuil de relance, en jours")
    .inputValue();

  // Too long: refused beside its field, nothing cut.
  await instructions.fill("x".repeat(2501));
  await save(page);
  await expect(instructions).toHaveAttribute("aria-invalid", "true");
  await expect(form(page)).toContainText("2 500 au plus.");

  await instructions.fill("Jamais « dynamique ». Phrases courtes.");
  await form(page)
    .getByLabel("Lettre modèle 1")
    .fill("Madame, Monsieur,\n\nUne lettre que j'ai écrite.");
  await save(page);
  await expect(saved(page)).toBeVisible();

  await page.reload();
  await expect(instructions).toHaveValue(
    "Jamais « dynamique ». Phrases courtes.",
  );
  await expect(form(page).getByLabel("Lettre modèle 1")).toHaveValue(
    "Madame, Monsieur,\n\nUne lettre que j'ai écrite.",
  );
  await expect(
    form(page).getByLabel("Lettre modèle 2 (facultative)"),
  ).toHaveValue("");
  // The threshold of the other form did not move.
  await expect(page.getByLabel("Seuil de relance, en jours")).toHaveValue(
    threshold,
  );

  await instructions.fill("");
  await form(page).getByLabel("Lettre modèle 1").fill("");
  await save(page);
  await expect(saved(page)).toBeVisible();
});

test("on a 320 px phone, the Réglages and their letters fit the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await logIn(page);
  await page.goto("/admin/reglages");
  await expect(form(page)).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, the Réglages and their letters (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await page.goto("/admin/reglages");
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );
    await expect(form(page)).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}
