// Called once when the Next server starts: starts the Tâches planifiées (ADR 0012), only
// on the Node.js runtime of a running server, and only when `SCHEDULER=on`.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.SCHEDULER !== "on") return;
  const { startScheduler } = await import("./scheduler/start");
  startScheduler();
}
