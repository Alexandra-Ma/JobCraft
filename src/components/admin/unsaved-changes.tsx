"use client";

import { useRouter } from "next/navigation";
import { type RefObject, useEffect, useRef, useState } from "react";
import { Modal, modalDangerClass, modalPrimaryClass } from "./modal";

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
export const unsavedChanges = () =>
  shownForms(`form[${unsavedAttribute}]`).reduce(
    (total, form) => total + Number(form.getAttribute(unsavedAttribute)),
    0,
  );

/** A form's fields, by name; several values of one name (checkboxes) are joined. */
function snapshot(form: HTMLFormElement): Map<string, string> {
  return joined(new FormData(form));
}

function joined(entries: Iterable<[string, FormDataEntryValue]>) {
  const fields = new Map<string, string[]>();
  for (const [name, value] of entries) {
    if (name.startsWith("$") || typeof value !== "string") continue;
    fields.set(name, [...(fields.get(name) ?? []), value]);
  }
  return new Map(
    [...fields].map(([name, values]) => [name, values.join("\u0000")]),
  );
}

/**
 * The form as the server rendered it: the initial values of its fields, not their
 * current ones. Something typed before the page is ready still counts as a change.
 */
function initialSnapshot(form: HTMLFormElement): Map<string, string> {
  const entries: [string, string][] = [];
  for (const field of form.elements) {
    if (field instanceof HTMLInputElement) {
      if (!field.name || field.disabled) continue;
      if (field.type === "checkbox" || field.type === "radio") {
        if (field.defaultChecked) entries.push([field.name, field.value]);
      } else if (
        !["file", "submit", "button", "reset", "image"].includes(field.type)
      ) {
        entries.push([field.name, field.defaultValue]);
      }
    } else if (field instanceof HTMLTextAreaElement) {
      if (field.name && !field.disabled) {
        // As the field holds it: rendered in the browser, a saved `\r\n` stays in the
        // default value, while the current one always has `\n`.
        entries.push([field.name, field.defaultValue.replace(/\r\n?/g, "\n")]);
      }
    } else if (field instanceof HTMLSelectElement) {
      if (!field.name || field.disabled) continue;
      const options = [...field.options];
      const chosen = options.filter((option) => option.defaultSelected);
      // Without a selected option, a single choice list shows its first one.
      const initial =
        chosen.length > 0 || field.multiple ? chosen : options.slice(0, 1);
      for (const option of initial) entries.push([field.name, option.value]);
    }
  }
  return joined(entries);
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
  // Each count says which baseline it compares with.
  const [baseline, setBaseline] = useState<{
    key: number;
    fields: Map<string, string>;
  } | null>(null);
  const [counted, setCounted] = useState({ key: -1, changes: 0 });

  // A new baseline after each save.
  useEffect(() => {
    if (form.current) {
      setBaseline({ key: baselineKey, fields: initialSnapshot(form.current) });
    }
  }, [form, baselineKey]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: recount once the fields are remounted.
  useEffect(() => {
    const element = form.current;
    if (!element || !baseline) return;
    const count = () => {
      const changes = changedFields(baseline.fields, snapshot(element));
      // The same count keeps the same state: no render, no loop with the observer.
      setCounted((current) =>
        current.key === baseline.key && current.changes === changes
          ? current
          : { key: baseline.key, changes },
      );
    };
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

  // Right after a save, the fields are reset then remounted with the saved values
  // before the new baseline is taken: until then nothing is unsaved, or the save bar
  // would come back for an instant.
  const changes =
    baseline?.key === baselineKey && counted.key === baselineKey
      ? counted.changes
      : 0;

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
  const [asked, setAsked] = useState<{ to: Leaving; changes: number } | null>(
    null,
  );
  // The next history move is ours: let it through.
  const leaving = useRef(false);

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
      // Only a form with unsaved changes is saved: otherwise there is nothing to do.
      const forms = shownForms(
        `form[${corpusFormAttribute}][${unsavedAttribute}]`,
      );
      const focused = document.activeElement?.closest("form");
      const form = forms.find((candidate) => candidate === focused) ?? forms[0];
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
    <Modal
      open={asked !== null}
      // Échap: stay on the page.
      onClose={stay}
      title="Modifications non enregistrées"
      actions={
        <>
          <button type="button" onClick={leave} className={modalDangerClass}>
            Quitter sans enregistrer
          </button>
          <button
            type="button"
            data-autofocus
            onClick={stay}
            className={modalPrimaryClass}
          >
            Rester sur la page
          </button>
        </>
      }
    >
      <p>
        {changes === 1
          ? "1 modification n'est pas enregistrée. Si vous quittez cette page, elle sera perdue."
          : `${changes} modifications ne sont pas enregistrées. Si vous quittez cette page, elles seront perdues.`}
      </p>
    </Modal>
  );
}
