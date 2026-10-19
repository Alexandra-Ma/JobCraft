import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const views = [
  "/profile",
  "/experiences",
  "/experiences/elloha",
  "/skills",
  "/skills/react",
  "/education",
  "/projects",
  "/projects/refonte-saas-elloha",
  "/contact",
  "/resume",
  "/resume.json",
  "/openapi.json",
  "/projects/inconnu",
];

const configurations = [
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
] as const;

async function waitForPreview(page: Page) {
  await expect(
    page
      .getByRole("region", { name: "Requête" })
      .getByTestId("response-status"),
  ).toBeVisible();
  await expect(page.getByRole("main", { name: "Aperçu" })).not.toContainText(
    "Appel en cours",
  );
}

for (const configuration of configurations) {
  test.describe(`axe, thème ${configuration.name}`, () => {
    test.use({
      colorScheme: configuration.colorScheme,
      viewport: configuration.viewport,
    });

    for (const view of views) {
      test(`${view} en Rendu Humain`, async ({ page }) => {
        await page.goto(`/?route=${encodeURIComponent(view)}&rendu=humain`);
        await waitForPreview(page);

        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();

        expect(
          results.violations.map((violation) => ({
            id: violation.id,
            nodes: violation.nodes
              .map((node) => node.target.join(" "))
              .slice(0, 5),
          })),
        ).toEqual([]);
      });
    }
  });
}

for (const rendu of ["json", "yaml"]) {
  test(`axe, Rendu ${rendu.toUpperCase()}`, async ({ page }) => {
    await page.goto(`/?route=%2Fexperiences&domain=tech&rendu=${rendu}`);
    await waitForPreview(page);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });
}
