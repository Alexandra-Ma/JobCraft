import { logIn } from "./admin-login";
import { expect, test } from "./fixtures";

const lists = [
  {
    path: "/admin/competences",
    title: "Compétences",
    add: "Ajouter une Compétence",
  },
  { path: "/admin/annonces", title: "Annonces", add: "Ajouter une Annonce" },
  {
    path: "/admin/candidatures",
    title: "Candidatures",
    add: "Ajouter une Candidature",
  },
  { path: "/admin/cv", title: "CV", add: "Ajouter un CV" },
];

test("the pages of table: no wider than 1152 px on a wide screen, the same head", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await logIn(page);
  for (const list of lists) {
    await page.goto(list.path);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: new RegExp(`^${list.title} \\d+$`),
      }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: list.add })).toBeVisible();
    const width = await page
      .getByRole("main")
      .evaluate((main) => main.getBoundingClientRect().width);
    expect(width, list.path).toBeLessThanOrEqual(1152);
  }
});
