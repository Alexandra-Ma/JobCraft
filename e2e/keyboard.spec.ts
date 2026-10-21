import { expect, type Locator, type Page, test } from "@playwright/test";

/** Appuie sur Tab jusqu'à ce que l'élément ait le focus, comme un visiteur au clavier. */
async function tabTo(page: Page, target: Locator, max = 60) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    if (
      await target.evaluate((element) => element === document.activeElement)
    ) {
      // Un bouton radio masqué affiche son focus sur son libellé.
      const outline = await target.evaluate((element) => {
        const visible =
          element instanceof HTMLInputElement
            ? (element.closest("label") ?? element)
            : element;
        return getComputedStyle(visible).outlineStyle;
      });
      expect(outline, "focus visible").not.toBe("none");
      return;
    }
  }
  throw new Error("Élément jamais atteint au clavier");
}

test("tout le parcours se fait au clavier seul", async ({ page }) => {
  await page.goto("/");
  const preview = page.getByRole("main", { name: "Aperçu" });
  await expect(preview.getByRole("heading", { level: 1 })).toBeVisible();

  // Lien d'évitement : premier élément atteint, il mène à l'Aperçu.
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Aller à l'Aperçu" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(preview).toBeFocused();

  // Changer de Route.
  await page.locator("body").focus();
  const skillsRoute = page
    .getByRole("navigation", { name: "Routes" })
    .getByRole("button", { name: /^GET \/skills Comp/ });
  await tabTo(page, skillsRoute);
  await page.keyboard.press("Enter");
  await expect(
    preview.getByRole("heading", { level: 1, name: "Compétences" }),
  ).toBeVisible();

  // Choisir une valeur de paramètre avec les flèches.
  const firstCategory = page
    .getByRole("group", { name: /category/ })
    .getByRole("radio", { name: "tous" });
  await tabTo(page, firstCategory);
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("region", { name: "Requête" }).getByTestId("curl-command"),
  ).toContainText("category=frontend");

  // Changer de Rendu.
  const json = page
    .getByRole("group", { name: "Rendu" })
    .getByRole("button", { name: "JSON" });
  await tabTo(page, json);
  await page.keyboard.press("Space");
  await expect(json).toHaveAttribute("aria-pressed", "true");

  // La réponse défile au clavier.
  await tabTo(page, page.getByRole("region", { name: "Réponse JSON" }));

  // Thème.
  await page.locator("body").focus();
  const theme = page.getByRole("button", { name: /Passer au thème/ });
  await tabTo(page, theme);
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("les réponses sont annoncées aux lecteurs d'écran", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("main", { name: "Aperçu" }).getByRole("status"),
  ).toHaveText("Réponse 200 OK de /profile");
});

test.describe("sur téléphone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("le menu des Routes s'ouvre sur la Route courante et Échap rend le focus", async ({
    page,
  }) => {
    await page.goto("/");
    const toggle = page.getByRole("button", {
      name: /Ouvrir la liste des Routes/,
    });
    await tabTo(page, toggle);
    await page.keyboard.press("Enter");

    await expect(
      page
        .getByRole("navigation", { name: "Routes" })
        .getByRole("list")
        .getByRole("button", { name: /^GET \/profile/ }),
    ).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: /Ouvrir la liste des Routes/ }),
    ).toBeFocused();
  });
});
