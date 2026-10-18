import { expect, test } from "@playwright/test";

test.use({ colorScheme: "dark" });

test("le thème suit le système, et le choix manuel est mémorisé", async ({
  page,
}) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");

  await page.getByRole("button", { name: "Passer au thème clair" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");

  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(
    page.getByRole("button", { name: "Passer au thème sombre" }),
  ).toBeVisible();
});
