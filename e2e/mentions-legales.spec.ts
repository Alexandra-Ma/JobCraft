import { expect, test } from "./fixtures";

test("le pied de page mène aux mentions légales et à la confidentialité", async ({
  page,
}) => {
  await page.goto("/");

  await page
    .getByRole("link", { name: "Mentions légales et confidentialité" })
    .click();

  await expect(page).toHaveURL(/\/mentions-legales$/);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Mentions légales et confidentialité",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "Confidentialité" }),
  ).toBeVisible();
});
