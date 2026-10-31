import { readFile } from "node:fs/promises";
import { logIn } from "./admin-login";
import { expect, test } from "./fixtures";

test("Alexandra exports the complete Corpus, Visibility included", async ({
  page,
}) => {
  await logIn(page);

  const download = page.waitForEvent("download");
  // From the sidebar on large screens (the home page holds it on small ones).
  await page.getByRole("link", { name: "Exporter (JSON)" }).click();
  const file = await download;

  expect(file.suggestedFilename()).toMatch(/^corpus-\d{4}-\d{2}-\d{2}\.json$/);
  const corpus = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(corpus.profile.name).toBeTruthy();
  // The public Corpus carries no Visibility: finding it proves the export is the complete one.
  expect(corpus.experiences[0].visibility).toBe("public");
  // What the CV generator holds comes with it, its Plateformes at least.
  expect(corpus.generator.cvs).toBeInstanceOf(Array);
  expect(corpus.generator.plateformes.length).toBeGreaterThan(0);
});

test("the export sends back to the login page without a session", async ({
  request,
}) => {
  const response = await request.get("/admin/export", { maxRedirects: 0 });

  expect(response.status()).toBe(307);
  expect(response.headers().location).toMatch(/\/admin\/connexion$/);
});
