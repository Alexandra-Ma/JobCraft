import { defineConfig, devices } from "@playwright/test";

// Another worktree can run its tests at the same time on another port (`E2E_PORT`).
const port = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI
    ? [["list"], ["junit", { outputFile: "test-results/junit.xml" }]]
    : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /admin-.*\.spec\.ts/,
    },
    // Les tests qui écrivent dans le Corpus passent après les autres : la base est partagée.
    {
      name: "backoffice",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /admin-.*\.spec\.ts/,
      dependencies: ["chromium"],
    },
  ],
  webServer: {
    // Une base jetable, rechargée depuis les fixtures à chaque lancement.
    command: `rm -rf .e2e && pnpm seed && next build && next start --port ${port}`,
    env: {
      DATABASE_PATH: ".e2e/cv.db",
      // Le Backoffice des tests : mot de passe « mot-de-passe-e2e ».
      ADMIN_PASSWORD_HASH:
        "scrypt:32768:8:1:luO0kUhS6pTO1rU3tZS53w==:c21Z2dkqKXAwPpjBGgSZz9B2Y8sPuWF13PiREaCnCmA=",
      SESSION_SECRET: "secret-de-session-e2e",
      // The CV generator without a LLM: no API call in the tests.
      CV_PROVIDER: "demo",
      // As long as a LLM would take, give or take: to see the steps and to cancel.
      CV_DEMO_DELAY_MS: "1500",
      // A Recherche without network: a fake LinkedIn, for the Profils saying « démo ».
      SEARCH_CONNECTORS: "demo",
    },
    url: `http://localhost:${port}/api/v1/profile`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
