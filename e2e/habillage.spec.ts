import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const preview = (page: Page) => page.getByRole("main", { name: "Aperçu" });
const request = (page: Page) => page.getByRole("region", { name: "Requête" });
const habillageButton = (page: Page, name: string) =>
  page.getByRole("group", { name: "Habillage" }).getByRole("button", { name });
const renduButton = (page: Page, name: string) =>
  page.getByRole("group", { name: "Rendu" }).getByRole("button", { name });
const storedHabillage = (page: Page) =>
  page.evaluate(() => localStorage.getItem("cv:habillage"));
const choice = (page: Page) =>
  page.getByRole("dialog", {
    name: "Comment voulez-vous découvrir mon parcours ?",
  });

/** L'écran de choix entre en fondu : on l'audite une fois l'animation finie. */
async function settled(page: Page) {
  await expect(choice(page)).toBeVisible();
  // Gally est animée en boucle : on n'attend que les animations qui ont une fin.
  await choice(page).evaluate((dialog) =>
    Promise.all(
      dialog
        .getAnimations({ subtree: true })
        .filter(
          (animation) =>
            animation.effect?.getComputedTiming().iterations !== Infinity,
        )
        .map((animation) => animation.finished),
    ),
  );
}

/** Un visiteur qui revient, après avoir déjà choisi cet Habillage. */
async function returning(page: Page, habillage: "portfolio" | "api") {
  await page.addInitScript((value) => {
    try {
      if (!localStorage.getItem("cv:habillage")) {
        localStorage.setItem("cv:habillage", value);
      }
    } catch {
      // Page sans stockage (about:blank).
    }
  }, habillage);
}

async function expectPortfolio(page: Page) {
  await expect(preview(page).getByRole("heading", { level: 1 })).toBeVisible();
  await expect(request(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Paramètres" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("group", { name: "Rendu" })).toHaveCount(0);
}

test("à la première visite, l'écran de choix s'affiche et le choix est mémorisé", async ({
  page,
}) => {
  await page.goto("/");
  await expect(choice(page)).toBeVisible();
  await expect(
    choice(page).getByRole("button", { name: /Version portfolio/ }),
  ).toBeFocused();

  await choice(page)
    .getByRole("button", { name: /Version API/ })
    .click();
  await expect(choice(page)).toHaveCount(0);
  await expect(request(page).getByTestId("curl-command")).toBeVisible();
  await expect(page.getByRole("main", { name: "Aperçu" })).toBeFocused();
  expect(await storedHabillage(page)).toBe("api");

  await page.reload();
  await expect(request(page).getByTestId("curl-command")).toBeVisible();
  await expect(choice(page)).toHaveCount(0);
});

for (const how of ["Passer", "Échap"]) {
  test(`${how} affiche le Portfolio pour la session, sans rien mémoriser`, async ({
    page,
  }) => {
    await page.goto("/");
    await expect(choice(page)).toBeVisible();
    if (how === "Passer") {
      await choice(page).getByRole("button", { name: "Passer" }).click();
    } else {
      await page.keyboard.press("Escape");
    }
    await expect(choice(page)).toHaveCount(0);
    await expectPortfolio(page);
    expect(await storedHabillage(page)).toBeNull();

    // L'écran ne revient pas pendant la session…
    await page.reload();
    await expectPortfolio(page);
    await expect(choice(page)).toHaveCount(0);

    // … mais à la visite suivante.
    await page.evaluate(() => sessionStorage.clear());
    await page.reload();
    await expect(choice(page)).toBeVisible();
  });
}

test("un lien qui impose l'Habillage n'affiche pas l'écran de choix", async ({
  page,
}) => {
  await page.goto("/?habillage=api");
  await expect(request(page).getByTestId("curl-command")).toBeVisible();
  await expect(choice(page)).toHaveCount(0);
});

test("en Portfolio, ni curl, ni paramètres, ni sélecteur de Rendu, et le choix est mémorisé", async ({
  page,
}) => {
  await returning(page, "api");
  await page.goto("/?route=/experiences&rendu=json");
  await expect(renduButton(page, "JSON")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await habillageButton(page, "Portfolio").click();
  await expectPortfolio(page);
  // Le Rendu Humain est imposé, sans toucher au Rendu mémorisé.
  await expect(
    preview(page).getByRole("heading", { name: "Parcours" }),
  ).toBeVisible();
  await expect(page.getByText("Habillage Portfolio activé")).toBeAttached();
  expect(await storedHabillage(page)).toBe("portfolio");

  await page.reload();
  await expectPortfolio(page);
});

test("changer d'Habillage garde la Route courante et rend le Rendu mémorisé", async ({
  page,
}) => {
  await returning(page, "api");
  await page.goto("/?route=/projects/refonte-saas-elloha&rendu=json");
  await expect(preview(page)).toContainText('"id": "refonte-saas-elloha"');

  await habillageButton(page, "Portfolio").click();
  await expect(
    preview(page).getByRole("heading", {
      level: 1,
      name: "Refonte du SaaS elloha",
    }),
  ).toBeVisible();
  await expect(page).toHaveURL(/route=%2Fprojects%2Frefonte-saas-elloha/);

  await habillageButton(page, "API").click();
  await expect(renduButton(page, "JSON")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(request(page).getByTestId("curl-command")).toContainText(
    "/api/v1/projects/refonte-saas-elloha",
  );
});

test("un lien partagé impose l'Habillage sans l'enregistrer", async ({
  page,
}) => {
  await page.goto("/?route=/skills&habillage=portfolio");
  await expectPortfolio(page);
  expect(await storedHabillage(page)).toBeNull();

  // Le lien garde son Habillage tant que le visiteur navigue.
  await page
    .getByRole("navigation", { name: "Routes" })
    .getByRole("button", { name: /\/education/ })
    .click();
  await expect(page).toHaveURL(/habillage=portfolio/);

  // Un choix du visiteur remplace celui du lien, et l'enregistre.
  await habillageButton(page, "API").click();
  await expect(request(page).getByTestId("curl-command")).toBeVisible();
  await expect(page).not.toHaveURL(/habillage=/);
  expect(await storedHabillage(page)).toBe("api");
});

test("le lien partagé prime sur l'Habillage enregistré", async ({ page }) => {
  await returning(page, "portfolio");
  await page.goto("/");
  await expectPortfolio(page);

  await page.goto("/?habillage=api");
  await expect(request(page).getByTestId("curl-command")).toBeVisible();
  expect(await storedHabillage(page)).toBe("portfolio");
});

test("en Portfolio, une Route sans Rendu Humain ramène au profil", async ({
  page,
}) => {
  await page.goto("/?route=/openapi.json&habillage=portfolio");
  await expect(
    preview(page).getByRole("heading", {
      level: 1,
      name: "Alexandra Masvidal",
    }),
  ).toBeVisible();
  await expect(page).toHaveURL(/route=%2Fprofile/);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, écran de choix, thème ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    await settled(page);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      results.violations.map((violation) => ({
        id: violation.id,
        nodes: violation.nodes.map((node) => [
          node.target.join(" "),
          node.failureSummary,
        ]),
      })),
    ).toEqual([]);
  });

  test(`axe, Habillage Portfolio, thème ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/?route=/projects&habillage=portfolio");
    await expectPortfolio(page);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });
}

test.describe("sur téléphone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("l'écran de choix tient dans l'écran et passe l'audit axe", async ({
    page,
  }) => {
    await page.goto("/");
    await settled(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });
});
