import type { CvStore } from "@/corpus/cv-store";

/**
 * The generations running in this process, to cancel them (ADR 0005: a single process,
 * `next start`). On the global object: the Server Actions and the routes of Next can be
 * separate module instances.
 */
declare global {
  var cvGenerationsRunning: Map<number, AbortController> | undefined;
  var cvGenerationsRecovered: boolean | undefined;
}

const running = () => {
  globalThis.cvGenerationsRunning ??= new Map();
  return globalThis.cvGenerationsRunning;
};

/** Runs the generation in the background, cancellable until it ends. */
export function track(
  cvId: number,
  run: (signal: AbortSignal) => Promise<void>,
) {
  const controller = new AbortController();
  running().set(cvId, controller);
  return run(controller.signal).finally(() => running().delete(cvId));
}

/** Cancels a generation: the store first, then the work under way. */
export function cancelGeneration(store: CvStore, cvId: number): boolean {
  const cancelled = store.cancel(cvId);
  running().get(cvId)?.abort();
  return cancelled;
}

/**
 * Once per process: a generation still « running » that this process does not run was
 * cut by a restart (« reconstruire »). It is marked failed, to start again.
 */
export function recoverInterrupted(store: CvStore) {
  if (globalThis.cvGenerationsRecovered) return;
  globalThis.cvGenerationsRecovered = true;
  for (const state of store.states()) {
    if (state.generation === "running" && !running().has(state.id)) {
      store.fail(
        state.id,
        "Le site a redémarré pendant la génération : elle a été interrompue.",
      );
    }
  }
}
