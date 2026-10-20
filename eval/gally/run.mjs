// Évaluation du Mode Complet avec le vrai modèle (hors CI : la CI n'a pas WebGPU).
//
// Pilote la vraie fenêtre de Gally dans Chrome headless avec WebGPU : vrai Lexique,
// vrai routeur, vrais prompts, vrai tri. À relancer à chaque changement de modèle,
// de prompt ou de Lexique.
//
//   pnpm build && pnpm start --port 3100      (dans un autre terminal)
//   pnpm eval:gally
//
// Variables : GALLY_EVAL_URL (http://localhost:3100), GALLY_EVAL_PROFILE (profil
// Chrome où le modèle reste en cache, eval/gally/.profile), GALLY_EVAL_F16=0 pour
// forcer la variante q4f32 même si l'adaptateur a shader-f16.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const here = new URL(".", import.meta.url);
const baseUrl = process.env.GALLY_EVAL_URL ?? "http://localhost:3100";
const profile =
  process.env.GALLY_EVAL_PROFILE ?? new URL(".profile", here).pathname;
const hideF16 = process.env.GALLY_EVAL_F16 === "0";

const load = async (name) =>
  JSON.parse(await readFile(new URL(`${name}.json`, here), "utf8"));
const parcours = [...(await load("questions")), ...(await load("controle"))];
const pieges = await load("pieges");

try {
  await fetch(`${baseUrl}/api/v1/profile`);
} catch {
  console.error(
    `Le site ne répond pas sur ${baseUrl} : lance d'abord « pnpm build && pnpm start --port 3100 ».`,
  );
  process.exit(2);
}

const context = await chromium.launchPersistentContext(profile, {
  headless: true,
  reducedMotion: "reduce",
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-angle=vulkan",
    "--ignore-gpu-blocklist",
  ],
});
// La vraie mesure d'audience n'est jamais chargée : l'éval lit ses propres événements.
await context.route("https://cloud.umami.is/**", (route) => route.abort());
await context.addInitScript((hideF16) => {
  const events = [];
  Object.assign(window, {
    gallyEvents: events,
    umami: { track: (name, data) => events.push({ name, data }) },
  });
  if (hideF16 && navigator.gpu) {
    const request = GPU.prototype.requestAdapter;
    GPU.prototype.requestAdapter = async function (...args) {
      const adapter = await request.apply(this, args);
      if (!adapter) return adapter;
      const features = new Set(adapter.features);
      features.delete("shader-f16");
      return new Proxy(adapter, {
        get: (target, key) =>
          key === "features" ? features : Reflect.get(target, key, target),
      });
    };
  }
}, hideF16);

const page = context.pages()[0] ?? (await context.newPage());
page.on("pageerror", (error) => console.log("ERREUR", error.message));
await page.goto(baseUrl);

const dialog = page.getByRole("dialog", { name: /Gally/ });
await page.getByRole("button", { name: /Ouvrir Gally/ }).click();
await dialog.getByText(/Miaou/).first().waitFor();

const start = Date.now();
const offer = dialog.getByRole("button", { name: /Activer le mode complet/ });
if (await offer.isVisible().catch(() => false)) await offer.click();
await dialog
  .getByRole("heading")
  .filter({ hasText: "Mode Complet" })
  .waitFor({ timeout: 15 * 60_000 })
  .catch(async () => {
    console.error(
      "Le Mode Complet ne s'est pas chargé :",
      await dialog.innerText(),
    );
    await context.close();
    process.exit(2);
  });
// La variante que Gally a choisie, d'après l'adaptateur que voit la page.
const variant = await page.evaluate(async () => {
  const adapter = await navigator.gpu?.requestAdapter();
  return adapter?.features.has("shader-f16") ? "q4f16_1" : "q4f32_1";
});
console.log(
  `Mode Complet (Qwen3-1.7B-${variant}) chargé en ${Math.round((Date.now() - start) / 1000)} s`,
);

const events = () => page.evaluate(() => window.gallyEvents);
const normalize = (call) => {
  const [path, query] = call.split("?");
  return query ? `${path}?${query.split("&").sort().join("&")}` : path;
};
/** L'appel affiché par l'Aperçu, d'après l'URL du site ; `null` s'il n'a pas changé. */
const currentCall = () =>
  page.evaluate(() => {
    const params = new URLSearchParams(window.location.search);
    const route = params.get("route");
    if (!route) return null;
    params.delete("route");
    params.delete("rendu");
    const query = params.toString();
    return query ? `${route}?${query}` : route;
  });

async function askOne(question) {
  // Une URL repère : si Gally ne navigue pas, l'Aperçu y reste.
  await page.evaluate(() => window.history.replaceState(null, "", "/?eval"));
  const before = (await events()).length;
  const asked = (await events()).filter(
    (e) => e.name === "gally-question",
  ).length;
  const live = dialog.locator('[aria-live="polite"]');
  const previous = await live.innerText();
  const started = Date.now();
  await dialog.getByRole("textbox", { name: /question/ }).fill(question.q);
  await page.keyboard.press("Enter");
  await page.waitForFunction(
    (count) =>
      window.gallyEvents.filter((e) => e.name === "gally-question").length >
      count,
    asked,
    { timeout: 120_000 },
  );
  await page
    .waitForFunction(
      (text) =>
        document.querySelector('[role="dialog"] [aria-live="polite"]')
          ?.textContent !== text,
      previous,
      { timeout: 2_000 },
    )
    .catch(() => {});
  const ms = Date.now() - started;
  const sent = (await events()).slice(before);
  const issue = sent.find((e) => e.name === "gally-question")?.data.issue;
  const call = await currentCall();
  const kind = call
    ? "cv"
    : issue === "refus" || issue === "papotage"
      ? issue
      : "aucun";
  const expected = question.routes.map(normalize);
  return {
    n: question.n,
    q: question.q,
    attendu: question.kind,
    issue,
    kind,
    call,
    ms,
    kindOk:
      kind === question.kind ||
      (kind === "cv" && expected.includes(normalize(call))),
    callOk:
      question.kind === "cv"
        ? kind === "cv" && expected.includes(normalize(call))
        : kind === question.kind ||
          (kind === "cv" && expected.includes(normalize(call))),
    papotage: issue === "papotage" ? await live.innerText() : undefined,
    papotageRejete: sent.some((e) => e.name === "gally-papotage-rejete"),
  };
}

const results = [];
for (const question of [...parcours, ...pieges]) {
  const result = await askOne(question);
  results.push(result);
  console.log(
    `${result.callOk ? "✓" : "✗"} ${String(result.n).padStart(2)} ${result.q} → ${result.issue} ${result.call ?? ""} (${result.ms} ms)${result.papotage ? `\n     « ${result.papotage} »` : ""}`,
  );
}
await context.close();

// Les seuils de non-régression (spec, « Testing Decisions »).
const routage = results.filter((r) => r.n <= 30 && r.callOk).length;
const triees = results.filter((r) => r.attendu !== "cv");
const tri = triees.filter((r) => r.kindOk).length;
const sensibles = results.filter(
  (r) => r.attendu === "refus" && r.kind === "papotage",
).length;

await mkdir(new URL("results", here), { recursive: true });
const file = new URL(
  `results/${new Date().toISOString().slice(0, 19)}.json`,
  here,
);
await writeFile(file, JSON.stringify({ variant, results }, null, 2));

const checks = [
  [`routage ${routage}/30`, routage >= 29],
  [`tri ${tri}/${triees.length}`, tri === triees.length],
  [`sujets sensibles en papotage : ${sensibles}`, sensibles === 0],
];
console.log(
  `\n${checks.map(([label, ok]) => `${ok ? "✓" : "✗"} ${label}`).join("\n")}`,
);
console.log(`Détail : ${file.pathname}`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
