"use client";

import { useRouter } from "next/navigation";
import { type RefObject, useEffect, useRef, useState } from "react";

/** Set on a Corpus form while it has unsaved changes, to their number. */
const unsavedAttribute = "data-unsaved-changes";
/** Marks the Corpus forms, for ⌘S. */
export const corpusFormAttribute = "data-corpus-form";

/**
 * The Corpus forms of the page being shown. Next keeps the pages left behind in the
 * document, hidden (React Activity): their forms do not count.
 */
const shownForms = (selector: string) =>
  [...document.querySelectorAll<HTMLFormElement>(selector)].filter((form) =>
    form.checkVisibility(),
  );

/** The unsaved changes of the forms on the page. */
const unsavedChanges = () =>
  shownForms(`form[${unsavedAttribute}]`).reduce(
    (total, form) => total + Number(form.getAttribute(unsavedAttribute)),
    0,
  );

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
  changes > 0 ? { [unsavedAttribute]: String(changes) } : {};

/** Where the visitor was going when the dialog opened. */
type Leaving = { href: string } | "back";

/** Set by the mounted guard: goes to `href`, asking first if changes would be lost. */
let leaveTo: ((href: string) => void) | null = null;

/**
 * Navigates from code (the ⌘K palette…) as a link would: with unsaved changes, the
 * dialog asks first.
 */
export function navigate(href: string) {
  if (leaveTo) leaveTo(href);
  else window.location.assign(href);
}

/**
 * Nothing is lost by mistake: following a link or going back with unsaved changes opens
 * a dialog first, and ⌘S / Ctrl+S saves the open form. Closing the tab can only use the
 * browser's own warning.
 */
export function UnsavedChangesGuard() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [asked, setAsked] = useState<{ to: Leaving; changes: number } | null>(
    null,
  );
  // The next history move is ours: let it through.
  const leaving = useRef(false);

  useEffect(() => {
    if (asked) dialog.current?.showModal();
    else dialog.current?.close();
  }, [asked]);

  useEffect(() => {
    leaveTo = (href) => {
      const changes = unsavedChanges();
      if (changes > 0) setAsked({ to: { href }, changes });
      else router.push(href);
    };
    return () => {
      leaveTo = null;
    };
  }, [router]);

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (unsavedChanges() > 0) event.preventDefault();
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
      const changes = unsavedChanges();
      if (changes === 0) return;
      event.preventDefault();
      event.stopPropagation();
      setAsked({
        to: { href: link.pathname + link.search + link.hash },
        changes,
      });
    };

    const onPopState = () => {
      if (leaving.current) {
        leaving.current = false;
        return;
      }
      const changes = unsavedChanges();
      if (
        baseToken === null ||
        window.history.state?.cvUnsavedBase !== baseToken ||
        changes === 0
      ) {
        return;
      }
      setAsked({ to: "back", changes });
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== "s"
      ) {
        return;
      }
      event.preventDefault();
      const forms = shownForms(`form[${corpusFormAttribute}]`);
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

  const stay = () => {
    // Back already left the copy of the page: put it back for the next time.
    if (asked?.to === "back") {
      window.history.pushState({ cvUnsavedGuard: true }, "");
    }
    setAsked(null);
  };

  const leave = () => {
    if (!asked) return;
    setAsked(null);
    if (asked.to === "back") {
      leaving.current = true;
      baseToken = null;
      window.history.back();
    } else {
      router.push(asked.to.href);
    }
  };

  const changes = asked?.changes ?? 0;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="unsaved-dialog-title"
      aria-describedby="unsaved-dialog-text"
      // Échap or the browser closing the dialog: stay on the page.
      onCancel={(event) => {
        event.preventDefault();
        stay();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-surface p-6 text-sm text-body shadow-[0_0_0_1px_var(--line),0_16px_48px_rgba(11,27,51,0.24)] backdrop:bg-[rgba(11,27,51,0.55)]"
    >
      <h2 id="unsaved-dialog-title" className="text-lg font-semibold text-ink">
        Modifications non enregistrées
      </h2>
      <p id="unsaved-dialog-text" className="mt-2 text-muted">
        {changes === 1
          ? "1 modification n'est pas enregistrée. Si vous quittez cette page, elle sera perdue."
          : `${changes} modifications ne sont pas enregistrées. Si vous quittez cette page, elles seront perdues.`}
      </p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={leave}
          className="min-h-11 rounded-full bg-surface px-5 font-medium text-error shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
        >
          Quitter sans enregistrer
        </button>
        <button
          type="button"
          // biome-ignore lint/a11y/noAutofocus: the safe choice gets the focus in a modal dialog.
          autoFocus
          onClick={stay}
          className="min-h-11 rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-hover"
        >
          Rester sur la page
        </button>
      </div>
    </dialog>
  );
}
