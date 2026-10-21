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
    .getByRole("navigation", { name: "Sections" })
    .getByRole("button", { name: "Formation" })
    .click();
  await expect(page).toHaveURL(/route=%2Feducation.*habillage=portfolio/);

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
    preview(page).getByRole("heading", { level: 1, name: "À propos" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/route=%2Fprofile/);
});

const sections = (page: Page) =>
  page.getByRole("navigation", { name: "Sections" });
const banner = (page: Page) =>
  page.getByRole("region", { name: "Présentation" });

test("le Portfolio a une bannière et un menu en français, sans méthode ni chemin", async ({
  page,
}) => {
  await page.goto("/?habillage=portfolio");
  await expect(banner(page)).toContainText("Alexandra Masvidal");
  await expect(banner(page)).toContainText(
    "Je fais le lien entre besoins métier et solutions techniques.",
  );
  await expect(sections(page).getByRole("button")).toHaveText([
    "À propos",
    "Projets",
    "Parcours",
    "Compétences",
    "Formation",
    "Contact",
  ]);
  await expect(sections(page)).not.toContainText("GET");
  await expect(page.getByRole("navigation", { name: "Routes" })).toHaveCount(0);

  await sections(page).getByRole("button", { name: "Parcours" }).click();
  await expect(
    sections(page).getByRole("button", { name: "Parcours" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveURL(/route=%2Fexperiences/);

  await banner(page).getByRole("button", { name: "Me contacter" }).click();
  await expect(page).toHaveURL(/route=%2Fcontact/);
  await expect(
    sections(page).getByRole("button", { name: "Contact" }),
  ).toHaveAttribute("aria-current", "page");
});

test("une page de détail garde son entrée parente active", async ({ page }) => {
  await page.goto("/?habillage=portfolio&route=/projects/refonte-saas-elloha");
  await expect(
    sections(page).getByRole("button", { name: "Projets" }),
  ).toHaveAttribute("aria-current", "page");
  await preview(page)
    .getByRole("button", { name: /Tous les projets/ })
    .click();
  await expect(page).toHaveURL(/route=%2Fprojects&/);
});

test("au défilement, la bannière se replie et l'identité apparaît dans l'en-tête", async ({
  page,
}) => {
  await page.goto("/?habillage=portfolio&route=/experiences");
  await expect(banner(page)).toHaveAttribute("aria-busy", "false");
  // La page doit être assez longue pour défiler : on attend les Expériences.
  await expect(preview(page)).toContainText("DGFIP");
  const identity = page.locator(".site-identity");
  await expect(identity).toBeHidden();

  await page.evaluate(() => window.scrollTo(0, 1200));
  await expect(page.locator("html")).toHaveAttribute(
    "data-banniere",
    "repliee",
  );
  await expect(identity).toBeVisible();
  await expect(sections(page)).toBeInViewport();

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator("html")).not.toHaveAttribute("data-banniere");
});

test("en Portfolio, FR / EN pilote la langue des appels et du menu", async ({
  page,
}) => {
  await page.goto("/?habillage=portfolio&route=/experiences");
  const langs = page.getByRole("group", { name: "Langue", exact: true });
  await expect(sections(page).getByRole("button").first()).toHaveText(
    "À propos",
  );

  const english = page.waitForRequest((req) =>
    req.url().endsWith("/api/v1/experiences?lang=en"),
  );
  await langs.getByRole("button", { name: /English/ }).click();
  await english;
  await expect(page).toHaveURL(/lang=en/);
  await expect(langs.getByRole("button", { name: /English/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(sections(page).getByRole("button").first()).toHaveText("About");
  await expect(
    banner(page).getByRole("button", { name: "Contact me" }),
  ).toBeVisible();

  // La langue suit les navigations.
  const projects = page.waitForRequest((req) =>
    req.url().endsWith("/api/v1/projects?lang=en"),
  );
  await sections(page).getByRole("button", { name: "Projects" }).click();
  await projects;

  // Et elle se retrouve en rechargeant la page.
  await page.reload();
  await expect(sections(page).getByRole("button").first()).toHaveText("About");

  await langs.getByRole("button", { name: /Français/ }).click();
  await expect(page).not.toHaveURL(/lang=/);
  await expect(sections(page).getByRole("button").first()).toHaveText(
    "À propos",
  );
});

test("le sélecteur de langue n'existe qu'en Portfolio", async ({ page }) => {
  await page.goto("/?habillage=api");
  await expect(request(page).getByTestId("curl-command")).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Langue", exact: true }),
  ).toHaveCount(0);
});

test("« À propos » montre des chiffres calculés, le poste actuel et le Projet phare", async ({
  page,
}) => {
  await page.goto("/?habillage=portfolio");
  await expect(
    preview(page).getByRole("heading", { level: 1, name: "À propos" }),
  ).toBeVisible();
  await expect(preview(page)).toContainText(
    "projets présentés, dont 2 en ligne",
  );
  await expect(preview(page)).toContainText(
    "ans d'expérience en développement web et mobile",
  );
  await expect(preview(page)).toContainText("En ce moment");
  await expect(preview(page)).toContainText("Projet phare");

  await preview(page).getByRole("button", { name: "Voir le projet" }).click();
  await expect(page).toHaveURL(/route=%2Fprojects%2Frefonte-saas-elloha/);
});

test("en Portfolio, le Parcours se filtre par domaine", async ({ page }) => {
  await page.goto("/?habillage=portfolio&route=/experiences");
  const filter = preview(page).getByRole("group", { name: "Domaine" });
  await filter.getByRole("button", { name: "Juridique" }).click();
  await expect(page).toHaveURL(/domain=legal/);
  await expect(
    filter.getByRole("button", { name: "Juridique" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(preview(page)).toContainText("DGFIP");

  await filter.getByRole("button", { name: "Tout" }).click();
  await expect(page).not.toHaveURL(/domain=/);
});

test("changer d'Habillage joue l'animation « compilation », puis le switch reste utilisable", async ({
  page,
}) => {
  await returning(page, "portfolio");
  await page.goto("/?route=/projects");
  await expectPortfolio(page);
  const html = page.locator("html");

  await habillageButton(page, "API").click();
  await expect(html).toHaveAttribute("data-transition-habillage", "vers-api");
  await expect(html).not.toHaveAttribute("data-transition-habillage", {
    timeout: 3000,
  });
  await expect(request(page).getByTestId("curl-command")).toBeVisible();

  await habillageButton(page, "Portfolio").click();
  await expect(html).toHaveAttribute(
    "data-transition-habillage",
    "vers-portfolio",
  );
  await expect(html).not.toHaveAttribute("data-transition-habillage", {
    timeout: 3000,
  });
  await expectPortfolio(page);
});

test("le premier choix, sur l'écran, s'anime et s'annonce", async ({
  page,
}) => {
  await page.goto("/");
  await expect(choice(page)).toBeVisible();
  await choice(page)
    .getByRole("button", { name: /Version portfolio/ })
    .click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-transition-habillage",
    "vers-portfolio",
  );
  await expect(page.getByText("Habillage Portfolio activé")).toBeAttached();
});

test("après un rechargement en Portfolio, l'API rend le Rendu mémorisé", async ({
  page,
}) => {
  await returning(page, "api");
  await page.goto("/?route=/projects");
  // Le Rendu choisi par le visiteur est mémorisé.
  await renduButton(page, "JSON").click();
  await expect(renduButton(page, "JSON")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await habillageButton(page, "Portfolio").click();
  await expectPortfolio(page);
  await expect(page).not.toHaveURL(/rendu=/);

  await page.reload();
  await expectPortfolio(page);
  await habillageButton(page, "API").click();
  await expect(renduButton(page, "JSON")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("en EN, une navigation n'appelle l'API qu'une fois, en anglais", async ({
  page,
}) => {
  await page.goto("/?habillage=portfolio&route=/experiences&lang=en");
  await expect(sections(page).getByRole("button").first()).toHaveText("About");
  const calls: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/v1/projects")) calls.push(req.url());
  });
  await sections(page).getByRole("button", { name: "Projects" }).click();
  await expect(preview(page).getByRole("heading", { level: 1 })).toBeVisible();
  expect(calls.filter((url) => !url.includes("lang=en"))).toEqual([]);
  await expect(sections(page).locator("ul")).toHaveAttribute("lang", "en");
});

test("à l'impression, l'Habillage API prend la mise en forme du Portfolio", async ({
  page,
}) => {
  await returning(page, "api");
  await page.goto("/?route=/projects&rendu=humain");
  const caseStudy = preview(page).getByText("Voir l'étude de cas").first();
  await expect(caseStudy).toBeHidden();
  await page.emulateMedia({ media: "print" });
  await expect(caseStudy).toBeVisible();
});

test("avec prefers-reduced-motion, le changement d'Habillage est immédiat", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await returning(page, "api");
  await page.goto("/?route=/projects");
  await expect(request(page).getByTestId("curl-command")).toBeVisible();

  await habillageButton(page, "Portfolio").click();
  expect(
    await page.locator("html").getAttribute("data-transition-habillage"),
  ).toBeNull();
  await expect(request(page)).toHaveCount(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  for (const route of [
    "/profile",
    "/projects/refonte-saas-elloha",
    "/experiences",
    "/skills",
    "/education",
    "/contact",
  ]) {
    test(`axe, Portfolio ${route}, thème ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto(
        `/?habillage=portfolio&route=${encodeURIComponent(route)}`,
      );
      await expect(preview(page)).toHaveAttribute("aria-busy", "false");
      await expect(
        preview(page).getByRole("heading", { level: 1 }),
      ).toBeVisible();

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        results.violations.map((violation) => ({
          id: violation.id,
          nodes: violation.nodes
            .map((node) => node.target.join(" "))
            .slice(0, 3),
        })),
      ).toEqual([]);
    });
  }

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

  test("le Portfolio tient dans l'écran et passe l'audit axe", async ({
    page,
  }) => {
    await page.goto("/?habillage=portfolio&route=/projects");
    await expectPortfolio(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });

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
