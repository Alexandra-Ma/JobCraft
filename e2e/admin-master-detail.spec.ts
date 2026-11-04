import { logIn } from "./admin-login";
import { expect, test } from "./fixtures";

test("the Projects list shows the provisional and featured badges", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/projets");
  const projects = page.getByRole("region", { name: "Projets" });

  await expect(
    projects.getByText("provisoire", { exact: true }).first(),
  ).toBeVisible();
  await expect(projects.getByText("phare", { exact: true })).toBeVisible();
});
