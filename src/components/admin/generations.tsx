"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { z } from "zod";
import { showToast } from "./toaster";

const generation = z.enum(["running", "done", "failed", "cancelled"]);

const statesSchema = z.object({
  cvs: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      generation,
      step: z.enum(["analysis", "selection", "writing", "report"]).optional(),
    }),
  ),
  /** The letters and messages of the Candidatures. */
  texts: z.array(
    z.object({
      candidatureId: z.number(),
      kind: z.enum(["letter", "message"]),
      generation,
    }),
  ),
});

export type GenerationState = z.infer<typeof statesSchema>["cvs"][number];
type TextState = z.infer<typeof statesSchema>["texts"][number];

/** How a text is named in a toast: « Message prêt. » */
const textNames: Record<TextState["kind"], string> = {
  letter: "Lettre",
  message: "Message",
};

/** The generations as last heard of, and the ones that ended while away from them. */
let states: GenerationState[] | null = null;
let texts: TextState[] = [];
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

/** Whether a generation ended while Alexandra was elsewhere: the dot on « CV ». */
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
 * « CV » unless its page is open, and the page refreshed.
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
      const previousTexts = texts;
      states = next.data.cvs;
      texts = next.data.texts;
      if (previous) {
        const open = Number(cvPage.exec(window.location.pathname)?.[1]);
        let changed = false;
        for (const text of next.data.texts) {
          const before = previousTexts.find(
            (other) =>
              other.candidatureId === text.candidatureId &&
              other.kind === text.kind,
          );
          if (before?.generation === text.generation) continue;
          changed = true;
          if (before?.generation !== "running") continue;
          const path = `/admin/candidatures/${text.candidatureId}`;
          const name = textNames[text.kind];
          if (text.generation === "done") {
            showToast(
              "success",
              `${name} prêt${text.kind === "letter" ? "e" : ""}.`,
              window.location.pathname === path
                ? {}
                : {
                    action: {
                      label: "Ouvrir la Candidature",
                      run: () => router.push(path),
                    },
                  },
            );
          } else if (text.generation === "failed") {
            showToast(
              "error",
              `La rédaction ${text.kind === "letter" ? "de la lettre" : "du message"} a échoué.`,
            );
          }
        }
        for (const state of next.data.cvs) {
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
