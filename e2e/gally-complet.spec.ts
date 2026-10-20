import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const gallyButton = (page: Page) =>
  page.getByRole("button", { name: /Ouvrir Gally/ });
const gally = (page: Page) => page.getByRole("dialog", { name: /Gally/ });
const offer = (page: Page) =>
  gally(page).getByRole("button", { name: /Activer le mode complet/ });

async function ask(page: Page, question: string) {
  await gally(page)
    .getByRole("textbox", { name: /question/ })
    .fill(question);
  await page.keyboard.press("Enter");
}

async function openGally(page: Page) {
  await gallyButton(page).click();
  await expect(gally(page)).toContainText("Miaou");
}

type Script = {
  /** WebGPU simulé : `null` pour un navigateur qui n'en a pas. */
  adapter: { maxBufferSize: number } | null;
  failLoad?: boolean;
  /** La sortie du tri, par question. */
  triage?: Record<string, string>;
  /** La réponse de papotage, par question. */
  papotage?: Record<string, string>;
};

/** Décrit la machine et le faux moteur avant que la page ne se charge. */
async function simulate(page: Page, script: Script) {
  await page.addInitScript((script: Script) => {
    const adapter = script.adapter && {
      features: { has: () => false },
      limits: {
        maxBufferSize: script.adapter.maxBufferSize,
        maxStorageBufferBindingSize: script.adapter.maxBufferSize,
      },
    };
    // Chrome plafonne deviceMemory à 8 : une machine capable l'atteint.
    Object.defineProperty(Navigator.prototype, "deviceMemory", {
      configurable: true,
      get: () => 8,
    });
    Object.defineProperty(Navigator.prototype, "gpu", {
      configurable: true,
      get: () =>
        adapter ? { requestAdapter: async () => adapter } : undefined,
    });
    const events: unknown[] = [];
    Object.assign(window, {
      umamiEvents: events,
      umami: {
        track: (name: string, data: unknown) => events.push({ name, data }),
      },
      gallyFakeEngine: {
        failLoad: script.failLoad,
        loadMs: 600,
        reply: (messages: { role: string; content: string }[]) => {
          const question = messages[1].content;
          // Le faux modèle répond comme Qwen3, avec son <think></think> vide.
          return messages[0].content.startsWith("Tu es Gally")
            ? (script.papotage?.[question] ?? "Miaou.")
            : `<think>\n\n</think>\n${script.triage?.[question] ?? '{"kind":"papotage"}'}`;
        },
      },
    });
  }, script);
}

const events = (page: Page) =>
  page.evaluate(
    () =>
      (
        window as unknown as {
          umamiEvents: { name: string; data?: Record<string, string> }[];
        }
      ).umamiEvents,
  );

const capable = { maxBufferSize: 4 * 2 ** 30 };

async function activate(page: Page) {
  await offer(page).click();
  await expect(gally(page).getByRole("progressbar")).toBeVisible();
  await expect(gally(page)).toContainText("Mode Complet prêt");
  await expect(gally(page).getByRole("heading")).toContainText("Mode Complet");
}

test("Gally propose le Mode Complet, montre la progression, puis trie : refus et papotage", async ({
  page,
}) => {
  await simulate(page, {
    adapter: capable,
    triage: {
      "Combien gagne Alexandra ?": '{"kind":"refus"}',
      "Tu connais d'autres chats ?": '{"kind":"papotage"}',
      "Écris-moi un poème": '{"kind":"papotage"}',
    },
    papotage: {
      "Tu connais d'autres chats ?":
        "Oui, des chats qui ronronnent et d'autres qui veulent jouer à la pelote !",
      "Écris-moi un poème": "Alexandra est la reine des ronrons.",
    },
  });
  await page.goto("/");
  await openGally(page);
  await expect(gally(page)).toContainText("Mode Simple");
  await expect(gally(page)).toContainText("Ta machine peut le porter");

  await offer(page).click();
  const progress = gally(page).getByRole("progressbar", {
    name: "Chargement du Mode Complet",
  });
  await expect(progress).toBeVisible();
  await expect(progress).toHaveAttribute("aria-valuenow", /\d+/);
  await expect(gally(page)).toContainText("Mode Complet prêt");
  await expect(progress).toHaveCount(0);

  // Une question routée par le code ne passe jamais par le modèle.
  await ask(page, "Tes projets");
  await expect(page).toHaveURL(/route=%2Fprojects/);

  // Refus : texte fixe et lien vers Contact.
  await ask(page, "Combien gagne Alexandra ?");
  await expect(gally(page)).toContainText("question pour Alexandra elle-même");
  await gally(page)
    .getByRole("button", { name: "Contacter Alexandra" })
    .click();
  await expect(page).toHaveURL(/route=%2Fcontact/);

  // Papotage : signalé comme ne venant pas du CV, puis retour vers le CV.
  await ask(page, "Tu connais d'autres chats ?");
  await expect(gally(page)).toContainText(
    "Gally papote — ceci ne vient pas du CV",
  );
  await expect(gally(page)).toContainText("jouer à la pelote");
  await expect(gally(page)).toContainText("Pour le sérieux");

  // Un papotage qui parle d'Alexandra est remplacé par un texte fixe.
  await ask(page, "Écris-moi un poème");
  await expect(gally(page)).toContainText("perdu le fil de ma pelote");
  await expect(gally(page)).not.toContainText("reine des ronrons");

  const sent = await events(page);
  expect(sent.map((event) => event.name)).toEqual(
    expect.arrayContaining([
      "gally-complet-propose",
      "gally-complet-active",
      "gally-complet-charge",
      "gally-papotage-rejete",
    ]),
  );
  expect(
    sent
      .filter((event) => event.name === "gally-question")
      .map((event) => event.data),
  ).toEqual([
    { mode: "complet", issue: "routee-code" },
    { mode: "complet", issue: "refus" },
    { mode: "complet", issue: "papotage" },
    { mode: "complet", issue: "papotage" },
  ]);
  expect(JSON.stringify(sent)).not.toContain("gagne");
});

test("une entité que le CV ne connaît pas : « le CV n'en parle pas », sans Expérience au hasard", async ({
  page,
}) => {
  await simulate(page, {
    adapter: capable,
    triage: {
      "As-tu travaillé chez Google ?":
        '{"kind":"cv","route":"/experiences/{id}","params":{"id":"toulouse-metropole"}}',
    },
  });
  await page.goto("/");
  await openGally(page);
  await activate(page);

  await ask(page, "As-tu travaillé chez Google ?");
  await expect(gally(page)).toContainText("Le CV n'en parle pas");
  await expect(page).toHaveURL(/route=%2Fexperiences(&|$)/);
  await expect(page).not.toHaveURL(/toulouse-metropole/);
});

test("si le chargement échoue, Gally revient d'elle-même au Mode Simple", async ({
  page,
}) => {
  await simulate(page, { adapter: capable, failLoad: true });
  await page.goto("/");
  await openGally(page);
  await offer(page).click();

  await expect(gally(page)).toContainText(
    "n'a pas réussi à charger le Mode Complet",
  );
  await expect(gally(page).getByRole("heading")).toContainText("Mode Simple");
  await expect(offer(page)).toBeVisible();
  expect((await events(page)).map((event) => event.name)).toContain(
    "gally-complet-echec",
  );

  // Une question non routée reçoit la réponse du Mode Simple.
  await ask(page, "Raconte-moi une blague");
  await expect(
    gally(page)
      .getByText(/je ne sais pas encore/)
      .first(),
  ).toBeVisible();
});

test("sans WebGPU, l'option est absente et Gally explique pourquoi", async ({
  page,
}) => {
  await simulate(page, { adapter: null });
  await page.goto("/");
  await openGally(page);
  await expect(gally(page)).toContainText("Ton navigateur n'a pas WebGPU");
  await expect(offer(page)).toHaveCount(0);
});

test("sur une machine modeste, l'option est proposée sans être mise en avant", async ({
  page,
}) => {
  await simulate(page, { adapter: { maxBufferSize: 256 << 20 } });
  await page.goto("/");
  await openGally(page);
  await expect(offer(page)).toBeVisible();
  await expect(gally(page)).toContainText("Ta machine risque de peiner");
});

test("le choix est mémorisé, et le modèle peut être supprimé du navigateur", async ({
  page,
}) => {
  await simulate(page, { adapter: capable });
  await page.goto("/");
  await openGally(page);
  await activate(page);

  // À la visite suivante, le modèle se recharge (depuis le cache) sans nouvelle demande.
  await page.reload();
  await openGally(page);
  await expect(gally(page)).toContainText("Mode Complet prêt");
  await expect(gally(page).getByRole("heading")).toContainText("Mode Complet");

  await gally(page)
    .getByRole("button", { name: "Supprimer le modèle de mon navigateur" })
    .click();
  await expect(gally(page)).toContainText("Modèle supprimé");
  await expect(gally(page).getByRole("heading")).toContainText("Mode Simple");
  expect((await events(page)).map((event) => event.name)).toContain(
    "gally-modele-supprime",
  );

  await page.reload();
  await openGally(page);
  await expect(offer(page)).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe, Mode Complet avec un papotage, thème ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await simulate(page, {
      adapter: capable,
      papotage: { "Raconte-moi une blague": "Pourquoi les chats dorment ?" },
    });
    await page.goto("/");
    await openGally(page);
    await activate(page);
    await ask(page, "Raconte-moi une blague");
    await expect(gally(page)).toContainText("Gally papote");

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      results.violations.map((violation) => ({
        id: violation.id,
        nodes: violation.nodes.map((node) => node.target.join(" ")).slice(0, 5),
      })),
    ).toEqual([]);
  });
}
