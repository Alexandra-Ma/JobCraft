"use client";

import { useSyncExternalStore } from "react";

/** Which language of the bilingual fields the forms show. */
export type LanguageView = "fr" | "en" | "both";

const views: readonly { view: LanguageView; label: string }[] = [
  { view: "fr", label: "FR" },
  { view: "en", label: "EN" },
  { view: "both", label: "FR + EN" },
];

const storageKey = "cv-admin-language-view";
const listeners = new Set<() => void>();

const isLanguageView = (value: string | null): value is LanguageView =>
  value === "fr" || value === "en" || value === "both";

function read(): LanguageView {
  try {
    const stored = localStorage.getItem(storageKey);
    return isLanguageView(stored) ? stored : "fr";
  } catch {
    return "fr";
  }
}

function write(view: LanguageView) {
  try {
    localStorage.setItem(storageKey, view);
  } catch {
    // Without storage (private browsing…), the choice lasts until the page reloads.
    fallback = view;
  }
  for (const listener of listeners) listener();
}

let fallback: LanguageView | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** The language view chosen on this device, French until then (and before hydration). */
export function useLanguageView(): LanguageView {
  return useSyncExternalStore(
    subscribe,
    () => fallback ?? read(),
    () => "fr",
  );
}

/** French, English or side by side: a preference of the device, not data. */
export function LanguageToggle() {
  const current = useLanguageView();
  return (
    <fieldset className="m-0 inline-flex rounded-lg border-0 bg-neutral p-1">
      <legend className="sr-only">Langue des champs</legend>
      {views.map(({ view, label }) => (
        <button
          key={view}
          type="button"
          aria-pressed={current === view}
          onClick={() => write(view)}
          className="min-h-9 rounded-md px-3 font-medium text-muted aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-[0_1px_2px_rgba(11,27,51,0.12)]"
        >
          {label}
        </button>
      ))}
    </fieldset>
  );
}
