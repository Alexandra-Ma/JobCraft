"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { z } from "zod";
import { showToast } from "./toaster";

const statesSchema = z.array(
  z.object({
    id: z.number(),
    name: z.string(),
    generation: z.enum(["running", "done", "failed", "cancelled"]),
    step: z.enum(["analysis", "selection", "writing", "report"]).optional(),
  }),
);

export type GenerationState = z.infer<typeof statesSchema>[number];

/** The generations as last heard of, and the ones that ended while away from them. */
let states: GenerationState[] | null = null;
let unseen: ReadonlySet<number> = new Set();
const listeners = new Set<() => void>();
const notify = () => {
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Where a generation stands, live; `null` until the first news. */
export function useGeneration(id: number): GenerationState | null {
  return useSyncExternalStore(
    subscribe,
    () => states?.find((state) => state.id === id) ?? null,
    () => null,
  );
}

/** Whether a generation ended while Alexandra was elsewhere: the dot on « CV générés ». */
export function useUnseenGenerations(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => unseen.size > 0,
    () => false,
  );
}

const cvPage = /^\/admin\/cv\/(\d+)$/;

/** No news from the live stream within this time: the proxy holds it back. */
const silenceLimit = 3000;
const pollEvery = 2000;

/**
 * Follows every generation from any page of the Backoffice (ADR 0005): the live stream
 * (SSE), or every 2 s if it does not get through. When one ends: a toast, the dot on
 * « CV générés » unless its page is open, and the page refreshed.
 */
export function GenerationWatcher() {
  const router = useRouter();
  const pathname = usePathname();

  // The CV shown is seen.
  useEffect(() => {
    const id = Number(cvPage.exec(pathname)?.[1]);
    if (unseen.has(id)) {
      unseen = new Set([...unseen].filter((other) => other !== id));
      notify();
    }
  }, [pathname]);

  useEffect(() => {
    const receive = (raw: unknown) => {
      const next = statesSchema.safeParse(raw);
      if (!next.success) return;
      const previous = states;
      states = next.data;
      if (previous) {
        const open = Number(cvPage.exec(window.location.pathname)?.[1]);
        let changed = false;
        for (const state of next.data) {
          const before = previous.find((other) => other.id === state.id);
          if (before?.generation === state.generation) continue;
          changed = true;
          if (before?.generation !== "running") continue;
          if (state.generation === "done") {
            showToast("success", `CV prêt : « ${state.name} ».`);
          } else if (state.generation === "failed") {
            showToast("error", `La génération de « ${state.name} » a échoué.`);
          }
          if (state.generation !== "cancelled" && state.id !== open) {
            unseen = new Set([...unseen, state.id]);
          }
        }
        // The list, the counts and the CV page show what changed.
        if (changed) router.refresh();
      }
      notify();
    };

    let poll: ReturnType<typeof setInterval> | undefined;
    const startPolling = () => {
      if (poll) return;
      const fetchStates = async () => {
        const response = await fetch("/admin/generations", {
          cache: "no-store",
        });
        if (response.ok) receive(await response.json());
      };
      void fetchStates();
      poll = setInterval(() => void fetchStates(), pollEvery);
    };

    const source = new EventSource("/admin/generations/events");
    const silence = setTimeout(() => {
      source.close();
      startPolling();
    }, silenceLimit);
    source.onmessage = (event) => {
      clearTimeout(silence);
      receive(JSON.parse(event.data));
    };

    return () => {
      clearTimeout(silence);
      source.close();
      clearInterval(poll);
    };
  }, [router]);

  return null;
}
