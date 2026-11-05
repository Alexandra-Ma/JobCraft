import { spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync, writeSync } from "node:fs";
import { dirname, join } from "node:path";

/** The Node options of the scripts in package.json: the same run as `pnpm <script>`. */
const nodeOptions = [
  "--disable-warning=ExperimentalWarning",
  "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
];

/**
 * Runs `scripts/<script>` in a child process of the site (not detached: it dies with the
 * server), its output appended to `logFile`. Resolves with its exit code, or undefined
 * when it could not run; never rejects (ADR 0012).
 */
export function runScript({
  name,
  script,
  logFile,
  log,
}: {
  /** The Tâche planifiée, in the logs. */
  name: string;
  script: string;
  logFile: string;
  log: (message: string) => void;
}): Promise<number | undefined> {
  return new Promise((resolve) => {
    let fd: number;
    try {
      mkdirSync(dirname(logFile), { recursive: true });
      fd = openSync(logFile, "a");
      writeSync(fd, `\n=== ${new Date().toISOString()} ${name}\n`);
    } catch (error) {
      log(`Tâche planifiée ${name} : log impossible (${message(error)}).`);
      resolve(undefined);
      return;
    }
    let ended = false;
    const end = (code: number | undefined, summary: string) => {
      // `error` and `exit` may both come: the first one tells.
      if (ended) return;
      ended = true;
      try {
        writeSync(fd, `=== ${summary}\n`);
        closeSync(fd);
      } catch {
        // The log is a convenience: the server's log line still says how it ended.
      }
      log(`Tâche planifiée ${name} : ${summary}.`);
      resolve(code);
    };
    log(`Tâche planifiée ${name} : démarrée.`);
    const child = spawn(
      process.execPath,
      [...nodeOptions, join(process.cwd(), "scripts", script)],
      { cwd: process.cwd(), env: process.env, stdio: ["ignore", fd, fd] },
    );
    child.once("error", (error) => end(undefined, `échec (${message(error)})`));
    child.once("exit", (code, signal) =>
      code === null
        ? end(undefined, `arrêtée (${signal ?? "signal inconnu"})`)
        : end(code, `terminée, code ${code}`),
    );
  });
}

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
