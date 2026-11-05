import AxeBuilder from "@axe-core/playwright";
import { openCorpusStore } from "../src/corpus/store.ts";
import type { Connecteur } from "../src/search/connectors/types.ts";
import { demoReader } from "../src/search/reading.ts";
import { launchSearch } from "../src/search/run.ts";
import { confirmDeletion, logIn } from "./admin-login";
import { expect, test } from "./fixtures";

/**
 * Runs the daily search on the database of the tests, as `pnpm job-search` would, with
 * a fake LinkedIn: one offer for the Recherche of these `keywords` (the other tests'
 * Recherches find nothing), or a refusal. No network.
 */
async function dailySearch(
  keywords: string,
  offer: { id: string; title: string } | "refused",
) {
  const linkedin: Connecteur = {
    plateforme: "LinkedIn",
    maxPages: 1,
    detailRequest: true,
    async list(criteria) {
      if (criteria.keywords !== keywords) return { ok: true, cards: [] };
      if (offer === "refused") {
        return {
          ok: false,
          kind: "refused",
          reason: "LinkedIn refuse les requêtes (429).",
        };
      }
      return {
        ok: true,
        cards: [
          {
            externalId: offer.id,
            url: `https://www.linkedin.com/jobs/view/${offer.id}`,
            title: offer.title,
            company: "Initech",
          },
        ],
      };
    },
    async detail(card) {
      return {
        ok: true,
        offer: {
          text: `${card.title} chez Initech. Télétravail complet.`,
          title: card.title,
          company: "Initech",
          closed: false,
        },
      };
    },
  };
  const store = openCorpusStore(".e2e/cv.db");
  try {
    await launchSearch({
      db: store.connection(),
      connecteurs: [linkedin],
      reader: demoReader,
      pause: async () => {},
      trigger: "job",
    });
  } finally {
    store.close();
  }
}

test("what the daily search found: on the home page, in the Annonces, on the Annonce and in the Recherches", async ({
  page,
}) => {
  // New at each run, retries included: the database outlives a retry.
  const stamp = Date.now().toString(36);
  const name = `Dev Elm ${stamp}`;
  const job = `Développeuse Elm ${stamp}`;
  await logIn(page);
  await page.goto("/admin/candidatures/recherches/nouvelle");
  const form = page.getByRole("form", { name: "Profil de recherche" });
  await form.getByLabel("Nom").fill(name);
  await form.getByLabel("Mots-clés").fill(`elm ${stamp}`);
  await form.getByLabel("France entière").check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/recherches\/\d+$/);

  await dailySearch(`elm ${stamp}`, { id: stamp, title: job });
  await dailySearch(`elm ${stamp}`, "refused");

  await page.goto("/admin");
  const card = page.getByRole("region", { name: "Recherches" });
  await expect(card).toContainText("aujourd'hui");
  await expect(card).toContainText(
    "LinkedIn : LinkedIn refuse les requêtes (429).",
  );

  await card
    .getByRole("link", { name: /nouvelles? Annonces? aujourd'hui/ })
    .click();
  await expect(page).toHaveURL(/\/admin\/annonces\?origin=searches$/);
  const table = page.getByRole("table", { name: "Les Annonces" });
  await expect(table.getByRole("link", { name: job })).toBeVisible();

  // Only the Annonces of this Recherche, then only those added by hand.
  const origins = page.getByRole("navigation", { name: "Filtrer par origine" });
  await origins
    .getByRole("link", { name: new RegExp(`^${name} · 1$`) })
    .click();
  await expect(table.getByRole("row")).toHaveCount(2);
  await origins.getByRole("link", { name: /^Ajoutées à la main/ }).click();
  await expect(table.getByRole("link", { name: job })).toHaveCount(0);

  await page.goto("/admin/annonces?origin=searches");
  await table.getByRole("link", { name: job }).click();
  await expect(page.getByRole("main")).toContainText(
    `Trouvée par le Profil de recherche « ${name} »`,
  );
  await page.getByRole("link", { name: `« ${name} »` }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

  await page.goto("/admin/candidatures/recherches");
  await expect(
    page.getByRole("complementary", { name: /a échoué$/ }),
  ).toContainText("LinkedIn : LinkedIn refuse les requêtes (429).");
  await expect(
    page
      .getByRole("table", { name: "Les Profils de recherche" })
      .getByRole("row")
      .filter({ hasText: name }),
  ).toContainText("1 vue, 1 créée, en échec");
  // Both passes in the Journal des recherches: done with its Annonce, then failed.
  const journal = page.getByRole("table", { name: "Journal des recherches" });
  await expect(
    journal
      .getByRole("row")
      .filter({ hasText: "en échec" })
      .filter({ hasText: "LinkedIn : LinkedIn refuse les requêtes (429)." })
      .first(),
  ).toContainText("job");
  await expect(
    journal.getByRole("row").filter({ hasText: "terminée" }).first(),
  ).toContainText("LinkedIn");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);

  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/admin/candidatures/recherches", "/admin"]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("a Recherche some Annonce came from is archived when deleted, and stays in the statistics", async ({
  page,
}) => {
  const stamp = `${Date.now().toString(36)}b`;
  const name = `Dev Gleam ${stamp}`;
  await logIn(page);
  await page.goto("/admin/candidatures/recherches/nouvelle");
  const form = page.getByRole("form", { name: "Profil de recherche" });
  await form.getByLabel("Nom").fill(name);
  await form.getByLabel("Mots-clés").fill(`gleam ${stamp}`);
  await form.getByLabel("France entière").check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/recherches\/\d+$/);
  const path = new URL(page.url()).pathname;
  await dailySearch(`gleam ${stamp}`, {
    id: stamp,
    title: `Développeuse Gleam ${stamp}`,
  });

  await page.goto("/admin/candidatures/recherches");
  const stats = page.getByRole("region", { name: "Statistiques" });
  await expect(stats.getByRole("row").filter({ hasText: name })).toContainText(
    /1\s*1\s*0\s*0\s*0/,
  );

  await page.goto(path);
  await expect(page.getByRole("main")).toContainText(
    "Une Annonce en vient : il disparaît de la liste, mais reste dans les statistiques.",
  );
  await confirmDeletion(page, "ce Profil de recherche");
  await expect(page).toHaveURL("/admin/candidatures/recherches");
  await expect(
    page
      .getByRole("table", { name: "Les Profils de recherche" })
      .getByText(name),
  ).toHaveCount(0);
  await stats.getByText(/^Profils archivés/).click();
  await expect(
    page
      .getByRole("table", { name: "Statistiques des Profils archivés" })
      .getByRole("row")
      .filter({ hasText: name }),
  ).toBeVisible();
});

// In this file: the Recherches of its other tests never run at the same time as it.
test("« Lancer une recherche »: running, then told by a toast and in the Journal", async ({
  page,
}) => {
  const stamp = `${Date.now().toString(36)}c`;
  await logIn(page);
  await page.goto("/admin/candidatures/recherches/nouvelle");
  const form = page.getByRole("form", { name: "Profil de recherche" });
  await form.getByLabel("Nom").fill(`Démo ${stamp}`);
  // The fake LinkedIn of the tests has two offers for keywords saying « démo »: one
  // in remote work, one on site, set aside by the demo reading (ADR 0013).
  await form.getByLabel("Mots-clés").fill(`démo ${stamp}`);
  await form.getByLabel("France entière").check();
  await form.getByLabel("Télétravail").check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page).toHaveURL(/\/admin\/candidatures\/recherches\/\d+$/);

  await page.goto("/admin/candidatures/recherches");
  await page.getByRole("button", { name: "Lancer une recherche" }).click();
  const running = page.getByRole("button", { name: "Recherche en cours…" });
  await expect(running).toBeDisabled();

  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Recherche terminée : 1 Annonce créée." }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole("button", { name: "Lancer une recherche" }),
  ).toBeEnabled();
  const [latest] = await page
    .getByRole("table", { name: "Journal des recherches" })
    .getByRole("row")
    .all()
    .then((rows) => rows.slice(1));
  await expect(latest).toContainText("manuelle");
  await expect(latest).toContainText("terminée");
  await expect(latest).toContainText("LinkedIn");

  await page.goto("/admin/candidatures/recherches");
  // The offer on site was set aside: seen, not created.
  await expect(
    page
      .getByRole("row")
      .filter({ hasText: `Démo ${stamp}` })
      .getByRole("cell", { name: /2 vues, 1 créée$/ }),
  ).toBeVisible();

  await page.setViewportSize({ width: 320, height: 640 });
  await page.reload();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
