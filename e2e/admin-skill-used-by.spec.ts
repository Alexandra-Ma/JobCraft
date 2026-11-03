import AxeBuilder from "@axe-core/playwright";
import { logIn } from "./admin-login";
import { expect, type Page, test } from "./fixtures";

// The tests database is shared: what a test saves, it puts back.

const ellohaLabel = "Développeuse web et mobile frontend · elloha";

const usedBy = (page: Page) =>
  page.getByRole("group", { name: "Utilisée par" });
const search = (page: Page) =>
  usedBy(page).getByRole("combobox", {
    name: "Rattacher à une Expérience ou un Projet",
  });

async function save(page: Page) {
  await page.keyboard.press("ControlOrMeta+s");
  await expect(
    page.getByText(/\d+ modifications? non enregistrées?/),
  ).toBeHidden();
}

test("link a Skill to an Experience from its page, then unlink it", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/competences/react-native");
  await expect(
    usedBy(page).getByRole("button", { name: `Retirer ${ellohaLabel}` }),
  ).toHaveCount(0);

  await search(page).fill("elloha");
  await expect(
    usedBy(page).getByRole("option", { name: ellohaLabel }),
  ).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(
    usedBy(page).getByRole("button", { name: `Retirer ${ellohaLabel}` }),
  ).toBeVisible();
  // Still open, for the next one.
  await expect(search(page)).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("1 modification non enregistrée")).toBeVisible();
  await save(page);

  // The Experience cites it now, last of its Skills.
  await page.goto("/admin/experiences/elloha");
  await expect(
    page
      .getByRole("group", { name: "Compétences mises en œuvre" })
      .getByRole("button", { name: "Retirer React Native" }),
  ).toBeVisible();

  // Put back.
  await page.goto("/admin/competences/react-native");
  await usedBy(page)
    .getByRole("button", { name: `Retirer ${ellohaLabel}` })
    .click();
  await expect(page.getByText("1 modification non enregistrée")).toBeVisible();
  await save(page);
  await page.goto("/admin/experiences/elloha");
  await expect(
    page
      .getByRole("group", { name: "Compétences mises en œuvre" })
      .getByRole("button", { name: "Retirer React Native" }),
  ).toHaveCount(0);
});

test("on a 320 px phone, the section and its suggestions fit the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await logIn(page);
  await page.goto("/admin/competences/react");
  await search(page).click();
  await expect(usedBy(page).getByRole("listbox")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, a Skill's page with « Utilisée par » open (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await logIn(page);
    await page.goto("/admin/competences/react");
    await search(page).fill("e");
    await expect(usedBy(page).getByRole("listbox")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(results.violations).toEqual([]);
  });
}
