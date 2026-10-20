import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const gallyButton = (page: Page) =>
  page.getByRole("button", { name: /Ouvrir Gally/ });
const gally = (page: Page) => page.getByRole("dialog", { name: /Gally/ });
const preview = (page: Page) => page.getByRole("main", { name: "Aperçu" });

async function ask(page: Page, question: string) {
  await gally(page)
    .getByRole("textbox", { name: /question/ })
    .fill(question);
  await page.keyboard.press("Enter");
}

async function openGally(page: Page) {
  await gallyButton(page).click();
  // Gally est prête quand son Lexique est chargé : elle salue.
  await expect(gally(page)).toContainText("Miaou");
}

test("Gally dort en bas de l'écran, puis se réveille à l'ouverture", async ({
  page,
}) => {
  await page.goto("/");
  await expect(gallyButton(page)).toBeVisible();
  await expect(gallyButton(page)).toHaveAttribute("aria-expanded", "false");

  await openGally(page);
  await expect(gallyButton(page)).toHaveAttribute("aria-expanded", "true");
  await expect(gally(page)).toContainText("Miaou");
  await expect(gally(page)).toContainText("Mode Simple");
});

test("une question fait naviguer l'Aperçu et surligne les preuves ; Précédent l'annule", async ({
  page,
}) => {
  await page.goto("/");
  await openGally(page);
  await ask(page, "Où as-tu utilisé React ?");

  await expect(page).toHaveURL(/route=%2Fskills%2Freact/);
  await expect(
    preview(page).getByRole("heading", { level: 1, name: "React" }),
  ).toBeVisible();
  await expect(gally(page)).toContainText("GET /api/v1/skills/react");
  // Les Expériences et Projets qui prouvent la Compétence sont mis en avant.
  const highlighted = preview(page).locator("[data-surligne]");
  await expect(highlighted.first()).toBeVisible();
  await expect(
    preview(page).locator('[data-fait="react/experiences/elloha"]'),
  ).toHaveAttribute("data-surligne", "true");
  await expect(highlighted.first()).toContainText(
    "Fait mis en avant par Gally",
  );

  // « Aller au Fait » y place le focus.
  await gally(page)
    .getByRole("button", { name: "Aller au Fait mis en avant" })
    .click();
  await expect(highlighted.first()).toBeFocused();

  await page.goBack();
  await expect(page).not.toHaveURL(/skills/);
  await expect(preview(page).locator("[data-surligne]")).toHaveCount(0);
});

test("une question en anglais appelle la Route avec lang=en", async ({
  page,
}) => {
  await page.goto("/");
  await openGally(page);
  await ask(page, "Show me your tech experience");
  await expect(page).toHaveURL(
    /route=%2Fexperiences.*domain=tech.*lang=en|route=%2Fexperiences.*lang=en.*domain=tech/,
  );
  await expect(gally(page)).toContainText("The facts are shown in French");
});

test("une question non routée : Gally est perplexe et propose des exemples", async ({
  page,
}) => {
  await page.goto("/");
  await openGally(page);
  await ask(page, "Donne-moi la recette des crêpes");

  await expect(
    gally(page)
      .getByText(/je ne sais pas encore/)
      .first(),
  ).toBeVisible();
  await expect(page).not.toHaveURL(/route=/);
  // Un exemple se pose d'un clic.
  await gally(page)
    .getByRole("button", { name: "Comment te contacter ?" })
    .click();
  await expect(page).toHaveURL(/route=%2Fcontact/);
});

test("le Rendu courant est conservé, avec un lien vers le Rendu Humain", async ({
  page,
}) => {
  await page.goto("/?route=%2Fprofile&rendu=json");
  await openGally(page);
  await ask(page, "Tes projets");

  await expect(page).toHaveURL(/route=%2Fprojects&rendu=json/);
  await gally(page)
    .getByRole("button", { name: "Voir en Rendu Humain" })
    .click();
  await expect(page).toHaveURL(/rendu=humain/);
});

test("une question posée pendant le réveil de Gally reçoit sa réponse", async ({
  page,
}) => {
  // Le Lexique tarde à arriver : la question attend.
  await page.route("**/api/v1/projects", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.continue();
  });
  await page.goto("/");
  await gallyButton(page).click();
  await ask(page, "Tes compétences backend");
  await expect(page).toHaveURL(/route=%2Fskills&category=backend/);
});

test("au clavier : Entrée ouvre Gally sur le champ, Échap la ferme et rend le focus", async ({
  page,
}) => {
  await page.goto("/");
  await gallyButton(page).focus();
  await page.keyboard.press("Enter");
  const field = gally(page).getByRole("textbox", { name: /question/ });
  await expect(field).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(gally(page)).toHaveCount(0);
  await expect(gallyButton(page)).toBeFocused();
});

test("la réponse est annoncée aux lecteurs d'écran, et la mesure n'envoie jamais la question", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const events: unknown[] = [];
    Object.assign(window, {
      umamiEvents: events,
      umami: {
        track: (name: string, data: unknown) => events.push({ name, data }),
      },
    });
  });
  await page.goto("/");
  await openGally(page);
  await ask(page, "Quelle est ta formation ?");
  await expect(gally(page).locator('[aria-live="polite"]')).toHaveText(
    "Voici sa formation.",
  );

  const events = await page.evaluate(
    () =>
      (window as unknown as { umamiEvents: { name: string }[] }).umamiEvents,
  );
  expect(events.filter((event) => event.name === "gally-question")).toEqual([
    { name: "gally-question", data: { mode: "simple", issue: "routee-code" } },
  ]);
  expect(JSON.stringify(events)).not.toContain("formation");
});

test("Gally n'apparaît pas à l'impression", async ({ page }) => {
  await page.goto("/");
  await openGally(page);
  await page.emulateMedia({ media: "print" });
  await expect(gallyButton(page)).toBeHidden();
  await expect(gally(page)).toBeHidden();
});

for (const configuration of [
  {
    name: "clair",
    colorScheme: "light",
    viewport: { width: 1440, height: 900 },
  },
  {
    name: "sombre",
    colorScheme: "dark",
    viewport: { width: 1440, height: 900 },
  },
  {
    name: "mobile",
    colorScheme: "light",
    viewport: { width: 390, height: 844 },
  },
] as const) {
  test(`axe, fenêtre de Gally ouverte, thème ${configuration.name}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: configuration.colorScheme });
    await page.setViewportSize(configuration.viewport);
    await page.goto("/");
    await openGally(page);
    await ask(page, "Où as-tu utilisé React ?");
    await expect(
      preview(page).locator("[data-surligne]").first(),
    ).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      results.violations.map((violation) => ({
        id: violation.id,
        nodes: violation.nodes.map((node) => node.target.join(" ")).slice(0, 5),
      })),
    ).toEqual([]);
  });
}
