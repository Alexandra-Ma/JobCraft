import { dirname, join } from "node:path";
import { searchRunStore } from "@/corpus/search-run-store";
import { runScript } from "./run-script";
import { createScheduler, type ScheduledTask } from "./scheduler";

/** How often the Tâches planifiées are checked, after the check at start (ADR 0012). */
const checkEveryMs = 60 * 60_000;

/** The hour in Paris from which the Recherche job runs. */
const searchHour = 8;

const log = (message: string) => console.log(`[scheduler] ${message}`);

let started = false;

/**
 * Starts the Tâches planifiées of the site: checks them now, then every hour. Once per
 * server; without a database file there is nothing to run them against.
 */
export function startScheduler() {
  if (started) return;
  const database = process.env.DATABASE_PATH;
  if (!database || database === ":memory:") {
    log("DATABASE_PATH n'est pas un fichier : aucune Tâche planifiée.");
    return;
  }
  started = true;
  const logs = join(dirname(database), "logs");

  const tasks: ScheduledTask[] = [
    {
      name: "job-search",
      hour: searchHour,
      doneToday: (now) => searchRunStore().finishedToday(now, searchHour),
      run: async () => {
        await runScript({
          name: "job-search",
          script: "search.ts",
          logFile: join(logs, "job-search.log"),
          log,
        });
      },
    },
  ];

  const scheduler = createScheduler({ tasks, now: () => new Date(), log });
  scheduler.check();
  setInterval(() => scheduler.check(), checkEveryMs).unref();
  log(
    `démarré : ${tasks.map((task) => `${task.name} dès ${task.hour} h`).join(", ")}.`,
  );
}
