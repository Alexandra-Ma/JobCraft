import type { CoverTextKind, CoverTextStore } from "@/corpus/cover-text-store";

/**
 * The letters and messages being written in this process, to cancel them (ADR 0005).
 * On the global object, like the generations of the CV: the Server Actions and the
 * routes of Next can be separate module instances.
 */
declare global {
  var coverTextsRunning: Map<string, AbortController> | undefined;
  var coverTextsRecovered: boolean | undefined;
}

const running = () => {
  globalThis.coverTextsRunning ??= new Map();
  return globalThis.coverTextsRunning;
};

const keyOf = (candidatureId: number, kind: CoverTextKind) =>
  `${candidatureId}:${kind}`;

/** Runs the writing in the background, cancellable until it ends. */
export function trackCoverText(
  candidatureId: number,
  kind: CoverTextKind,
  run: (signal: AbortSignal) => Promise<void>,
) {
  const controller = new AbortController();
  const key = keyOf(candidatureId, kind);
  running().set(key, controller);
  return run(controller.signal).finally(() => running().delete(key));
}

/** Cancels a writing: the store first, then the work under way. */
export function cancelCoverText(
  store: CoverTextStore,
  candidatureId: number,
  kind: CoverTextKind,
): boolean {
  const cancelled = store.cancel(candidatureId, kind);
  running().get(keyOf(candidatureId, kind))?.abort();
  return cancelled;
}

/**
 * Once per process: a writing still « running » that this process does not run was cut
 * by a restart. It is marked failed, to start again.
 */
export function recoverInterruptedCoverTexts(store: CoverTextStore) {
  if (globalThis.coverTextsRecovered) return;
  globalThis.coverTextsRecovered = true;
  for (const state of store.states()) {
    if (
      state.generation === "running" &&
      !running().has(keyOf(state.candidatureId, state.kind))
    ) {
      store.fail(
        state.candidatureId,
        state.kind,
        "Le site a redémarré pendant la rédaction : elle a été interrompue.",
      );
    }
  }
}
