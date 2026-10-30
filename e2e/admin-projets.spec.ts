import { logIn, openSection } from "./admin-login";
import { expect, test } from "./fixtures";

test("une capture téléversée sur un Projet s'affiche dans le Rendu Humain", async ({
  page,
}) => {
  await logIn(page);
  await openSection(page, "Projets");
  // In the list, once shown: the home page links the same Project (provisional).
  await page
    .getByRole("region", { name: /^Projets/ })
    .getByRole("link", { name: /Suivi des maraudes/i })
    .click();
  await expect(page).toHaveURL(/\/admin\/projets\/suivi-maraudes$/);
  const form = page.getByRole("form", { name: "Projet" });
  const captures = form.getByRole("group", { name: "Captures d'écran" });
  const rows = captures.getByRole("group", { name: /^Capture \d+$/ });

  await captures.getByRole("button", { name: "Ajouter une capture" }).click();
  const count = await rows.count();
  const capture = rows.last();
  await capture
    .getByLabel("Téléverser une image")
    .setInputFiles("e2e/files/capture.png");
  // L'aperçu est décoratif (alt vide) : le texte alternatif se saisit à côté.
  await expect(capture.locator("img")).toHaveAttribute("src", /^\/uploads\//);
  await capture.getByLabel("Français").fill("Capture téléversée (test e2e)");
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Enregistré : le site public est à jour." }),
  ).toBeVisible();

  await page.goto("/?route=/projects/suivi-maraudes&rendu=humain");
  const image = page.getByRole("img", {
    name: "Capture téléversée (test e2e)",
  });
  await expect(image).toBeVisible();
  // L'image passe par l'optimiseur de Next, qui lit `/uploads/` : elle doit vraiment se charger.
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);

  await page.goto("/admin/projets/suivi-maraudes");
  await page
    .getByRole("button", { name: `Supprimer la capture ${count}` })
    .click();
  await page
    .getByRole("form", { name: "Projet" })
    .getByRole("button", { name: "Enregistrer" })
    .click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Enregistré : le site public est à jour." }),
  ).toBeVisible();
});

test("un fichier qui n'est pas une image est refusé au téléversement", async ({
  page,
}) => {
  await logIn(page);
  await page.goto("/admin/profil-et-contact");
  const photo = page.getByRole("group", { name: "Photo" });

  await photo
    .getByLabel(/Remplacer l'image|Téléverser une image/)
    .setInputFiles({
      name: "piege.png",
      mimeType: "image/png",
      buffer: Buffer.from("<svg><script>alert(1)</script></svg>"),
    });

  await expect(photo.getByText("Format non pris en charge")).toBeVisible();
});
