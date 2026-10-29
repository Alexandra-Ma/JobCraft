"use client";

import { type RefObject, useEffect, useState } from "react";

/** Set on a Corpus form while it has unsaved changes. */
const unsavedAttribute = "data-unsaved-changes";
/** Marks the Corpus forms, for ⌘S. */
export const corpusFormAttribute = "data-corpus-form";

const leaveMessage =
  "Des modifications ne sont pas enregistrées. Quitter quand même ? Elles seront perdues.";

const hasUnsavedChanges = () =>
  document.querySelector(`form[${unsavedAttribute}]`) !== null;

/** A form's fields, by name; several values of one name (checkboxes) are joined. */
function snapshot(form: HTMLFormElement): Map<string, string> {
  const fields = new Map<string, string[]>();
  for (const [name, value] of new FormData(form)) {
    if (name.startsWith("$") || typeof value !== "string") continue;
    fields.set(name, [...(fields.get(name) ?? []), value]);
  }
  return new Map(
    [...fields].map(([name, values]) => [name, values.join("\u0000")]),
  );
}

function changedFields(
  baseline: Map<string, string>,
  current: Map<string, string>,
) {
  const names = new Set([...baseline.keys(), ...current.keys()]);
  return [...names].filter((name) => baseline.get(name) !== current.get(name))
    .length;
}

/**
 * The browser's back button cannot be cancelled. While a form has unsaved changes, a
 * copy of the current history entry is pushed: « back » first lands on the original
 * entry, at the same address, where we can ask before really leaving.
 */
let baseToken: string | null = null;

function armBackGuard() {
  if (baseToken !== null && window.history.state?.cvUnsavedGuard) return;
  baseToken = crypto.randomUUID();
  // The current state carries Next's internals: kept as is on the original entry.
  window.history.replaceState(
    { ...window.history.state, cvUnsavedBase: baseToken },
    "",
  );
  // Next copies its internals into a state pushed from outside, without navigating.
  window.history.pushState({ cvUnsavedGuard: true }, "");
}

/**
 * The number of fields changed since the form was last loaded or saved. `baselineKey`
 * changes when the form shows freshly saved values: they become the new reference.
 * `viewKey` changes whenever the fields are remounted.
 */
export function useUnsavedChanges(
  form: RefObject<HTMLFormElement | null>,
  baselineKey: number,
  viewKey: string,
) {
  const [baseline, setBaseline] = useState<Map<string, string> | null>(null);
  const [changes, setChanges] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new baseline after each save.
  useEffect(() => {
    if (form.current) setBaseline(snapshot(form.current));
  }, [form, baselineKey]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: recount once the fields are remounted.
  useEffect(() => {
    const element = form.current;
    if (!element || !baseline) return;
    const count = () => setChanges(changedFields(baseline, snapshot(element)));
    count();
    // Typing, checkboxes, and rows or images changed by the form itself.
    const observer = new MutationObserver(count);
    observer.observe(element, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["value"],
    });
    element.addEventListener("input", count);
    element.addEventListener("change", count);
    return () => {
      observer.disconnect();
      element.removeEventListener("input", count);
      element.removeEventListener("change", count);
    };
  }, [form, baseline, viewKey]);

  useEffect(() => {
    if (changes > 0) armBackGuard();
  }, [changes]);

  return changes;
}

/** The attribute that marks a form with unsaved changes. */
export const unsavedProps = (changes: number) =>
  changes > 0 ? { [unsavedAttribute]: "" } : {};

/**
 * Nothing is lost by mistake: leaving the page (link, back, closing the tab) with unsaved
 * changes asks first, and ⌘S / Ctrl+S saves the open form.
 */
export function UnsavedChangesGuard() {
  useEffect(() => {
    let leaving = false;

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (hasUnsavedChanges()) event.preventDefault();
    };

    // Capture phase: before Next's links handle the click.
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      ) {
        return;
      }
      const link = event.target.closest("a[href]");
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.target === "_blank" ||
        link.hasAttribute("download") ||
        link.origin !== window.location.origin ||
        (link.pathname === window.location.pathname && link.hash !== "")
      ) {
        return;
      }
      if (hasUnsavedChanges() && !window.confirm(leaveMessage)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const onPopState = () => {
      if (leaving) {
        leaving = false;
        return;
      }
      if (
        baseToken === null ||
        window.history.state?.cvUnsavedBase !== baseToken ||
        !hasUnsavedChanges()
      ) {
        return;
      }
      if (window.confirm(leaveMessage)) {
        leaving = true;
        baseToken = null;
        window.history.back();
      } else {
        window.history.pushState({ cvUnsavedGuard: true }, "");
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== "s"
      ) {
        return;
      }
      event.preventDefault();
      const forms = [
        ...document.querySelectorAll<HTMLFormElement>(
          `form[${corpusFormAttribute}]`,
        ),
      ];
      const focused = document.activeElement?.closest("form");
      const form =
        forms.find((candidate) => candidate === focused) ??
        forms.find((candidate) => candidate.hasAttribute(unsavedAttribute)) ??
        (forms.length === 1 ? forms[0] : undefined);
      form?.requestSubmit();
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return null;
}
